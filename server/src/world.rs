// The single shared game state. Everything here runs on the server; clients
// only send intents (input, action) and render the snapshots they receive.

use rand::seq::SliceRandom;
use serde::{Deserialize, Serialize};

use crate::map::{HEIGHT, Map, TILE, WIDTH};

pub const TICK_SECS: f64 = 1.0 / 15.0;
const SPEED: f32 = 90.0;
const MAX_PLAYERS: usize = 8;
const IDLE_TIMEOUT: f64 = 10.0;
const ROUND_SECS: f64 = 240.0;
const RESET_DELAY: f64 = 15.0;
const CHOP_SECS: f64 = 2.0;
const SOUP_SECS: f64 = 10.0;
const ROAST_SECS: f64 = 12.0;
const EAT_SECS: f64 = 4.0;
const POT_MAX: usize = 3;
const SPAWN_TILES: [(i32, i32); 8] = [(13, 13), (15, 13), (17, 13), (19, 13), (13, 14), (15, 14), (17, 14), (19, 14)];
const POT_MIN: usize = 2;

// Facing index -> tile step. 0 down, 1 left, 2 up, 3 right.
const DIRS: [(i32, i32); 4] = [(0, 1), (-1, 0), (0, -1), (1, 0)];

// Option counts must match the client's character options.
const SKIN_COUNT: u8 = 5;
const HAIR_STYLE_COUNT: u8 = 5;
const HAIR_COLOR_COUNT: u8 = 6;
const SHIRT_COUNT: u8 = 7;
const PANTS_COUNT: u8 = 5;
const HAT_COUNT: u8 = 4;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Food {
    Veg,
    Greens,
    Loaf,
    ChoppedVeg,
    ChoppedGreens,
    Soup,
    Roast,
    Bread,
    Salad,
}

impl Food {
    pub fn name(self) -> &'static str {
        match self {
            Food::Veg => "vegetables",
            Food::Greens => "greens",
            Food::Loaf => "bread loaf",
            Food::ChoppedVeg => "chopped vegetables",
            Food::ChoppedGreens => "chopped greens",
            Food::Soup => "soup",
            Food::Roast => "roasted vegetables",
            Food::Bread => "bread",
            Food::Salad => "salad",
        }
    }

    pub fn is_dish(self) -> bool {
        matches!(self, Food::Soup | Food::Roast | Food::Bread | Food::Salad)
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Look {
    pub skin: u8,
    pub hair_style: u8,
    pub hair_color: u8,
    pub shirt: u8,
    pub pants: u8,
    pub hat: u8,
}

impl Look {
    fn clamped(self) -> Self {
        Self {
            skin: self.skin % SKIN_COUNT,
            hair_style: self.hair_style % HAIR_STYLE_COUNT,
            hair_color: self.hair_color % HAIR_COLOR_COUNT,
            shirt: self.shirt % SHIRT_COUNT,
            pants: self.pants % PANTS_COUNT,
            hat: self.hat % HAT_COUNT,
        }
    }
}

#[derive(Serialize)]
pub struct Player {
    pub id: String,
    pub name: String,
    pub look: Look,
    pub x: f32,
    pub y: f32,
    pub dir: u8,
    pub moving: bool,
    pub hand: Option<Food>,
    #[serde(skip)]
    input: (f32, f32),
    #[serde(skip)]
    last_seen: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    Dispenser(Food),
    Board,
    Pot,
    Oven,
    Bowl,
    Seat(usize),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Phase {
    Idle,
    Busy,
    Ready,
}

pub struct Station {
    pub tx: i32,
    pub ty: i32,
    pub kind: Kind,
    pub items: Vec<Food>,
    pub phase: Phase,
    until: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum WantState {
    Pending,
    Eating,
    Done,
}

#[derive(Serialize)]
pub struct Want {
    pub food: Food,
    pub state: WantState,
    #[serde(skip)]
    until: f64,
}

pub struct Guest {
    pub name: &'static str,
    pub look: Look,
    pub seat: usize,
    pub wants: Vec<Want>,
}

impl Guest {
    fn done(&self) -> bool {
        self.wants.iter().all(|w| w.state == WantState::Done)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RoundState {
    Playing,
    Won,
    Lost,
}

pub struct Round {
    pub number: u32,
    pub state: RoundState,
    pub started: f64,
    pub ended: f64,
    pub served: u32,
}

pub struct World {
    pub map: Map,
    pub players: Vec<Player>,
    pub stations: Vec<Station>,
    pub guests: Vec<Guest>,
    pub round: Round,
    now: f64,
}

#[derive(Debug)]
pub enum JoinError {
    Full,
}

fn seat_looks() -> [(&'static str, Look); 4] {
    [
        ("Mira", Look { skin: 1, hair_style: 4, hair_color: 2, shirt: 4, pants: 2, hat: 1 }),
        ("Tomas", Look { skin: 3, hair_style: 0, hair_color: 1, shirt: 0, pants: 0, hat: 0 }),
        ("Ines", Look { skin: 0, hair_style: 2, hair_color: 3, shirt: 5, pants: 4, hat: 3 }),
        ("Ola", Look { skin: 2, hair_style: 3, hair_color: 4, shirt: 3, pants: 1, hat: 1 }),
    ]
}

fn station_kind(c: u8, seat_count: &mut usize) -> Option<Kind> {
    Some(match c {
        b'F' => Kind::Dispenser(Food::Veg),
        b'G' => Kind::Dispenser(Food::Greens),
        b'L' => Kind::Dispenser(Food::Loaf),
        b'B' => Kind::Board,
        b'S' => Kind::Pot,
        b'O' => Kind::Oven,
        b'N' => Kind::Bowl,
        b'c' => {
            *seat_count += 1;
            Kind::Seat(*seat_count - 1)
        }
        _ => return None,
    })
}

fn raw_for_board(f: Food) -> Option<Food> {
    match f {
        Food::Veg => Some(Food::ChoppedVeg),
        Food::Greens => Some(Food::ChoppedGreens),
        Food::Loaf => Some(Food::Bread),
        _ => None,
    }
}

impl World {
    pub fn new() -> Self {
        let map = Map::new();
        let mut stations = Vec::new();
        let mut seats = 0;
        for ty in 0..HEIGHT as i32 {
            for tx in 0..WIDTH as i32 {
                if let Some(kind) = station_kind(map.char_at(tx, ty), &mut seats) {
                    stations.push(Station {
                        tx,
                        ty,
                        kind,
                        items: Vec::new(),
                        phase: Phase::Idle,
                        until: 0.0,
                    });
                }
            }
        }
        let mut world = Self {
            map,
            players: Vec::new(),
            stations,
            guests: Vec::new(),
            round: Round { number: 0, state: RoundState::Playing, started: 0.0, ended: 0.0, served: 0 },
            now: 0.0,
        };
        world.start_round();
        world
    }

    fn start_round(&mut self) {
        let mut foods = [Food::Soup, Food::Roast, Food::Bread, Food::Salad];
        self.guests = seat_looks()
            .into_iter()
            .enumerate()
            .map(|(seat, (name, look))| {
                foods.shuffle(&mut rand::rng());
                Guest {
                    name,
                    look,
                    seat,
                    wants: foods[..2]
                        .iter()
                        .map(|&food| Want { food, state: WantState::Pending, until: 0.0 })
                        .collect(),
                }
            })
            .collect();
        for st in &mut self.stations {
            st.items.clear();
            st.phase = Phase::Idle;
            st.until = 0.0;
        }
        for p in &mut self.players {
            p.hand = None;
        }
        self.round.number += 1;
        self.round.state = RoundState::Playing;
        self.round.started = self.now;
        self.round.served = 0;
    }

    pub fn join(&mut self, name: &str, look: Look) -> Result<String, JoinError> {
        if self.players.len() >= MAX_PLAYERS {
            return Err(JoinError::Full);
        }
        let id = format!("{:032x}", rand::random::<u128>());
        // Spread new arrivals over free floor in the living room.
        let (tx, ty) = SPAWN_TILES[self.players.len() % SPAWN_TILES.len()];
        let spawn = (tx as f32 * TILE + TILE / 2.0, ty as f32 * TILE + TILE / 2.0);
        let name: String = name.trim().chars().take(12).collect();
        let name = if name.is_empty() { "Friend".to_string() } else { name };
        self.players.push(Player {
            id: id.clone(),
            name,
            look: look.clamped(),
            x: spawn.0,
            y: spawn.1,
            dir: 0,
            moving: false,
            hand: None,
            input: (0.0, 0.0),
            last_seen: self.now,
        });
        Ok(id)
    }

    pub fn set_input(&mut self, id: &str, dx: f32, dy: f32) -> bool {
        let now = self.now;
        let Some(p) = self.players.iter_mut().find(|p| p.id == id) else {
            return false;
        };
        let len = (dx * dx + dy * dy).sqrt();
        p.input = if len > 1.0 { (dx / len, dy / len) } else { (dx, dy) };
        p.last_seen = now;
        if dx.abs() > 0.1 || dy.abs() > 0.1 {
            p.dir = if dx.abs() >= dy.abs() {
                if dx < 0.0 { 1 } else { 3 }
            } else if dy < 0.0 {
                2
            } else {
                0
            };
        }
        true
    }

    pub fn leave(&mut self, id: &str) -> Vec<String> {
        let mut logs = Vec::new();
        self.players.retain(|p| {
            if p.id == id {
                logs.push(format!("{} left the flat.", p.name));
                false
            } else {
                true
            }
        });
        logs
    }

    // Returns None for an unknown player.
    pub fn act(&mut self, id: &str) -> Option<Vec<String>> {
        let pi = self.players.iter().position(|p| p.id == id)?;
        let mut logs = Vec::new();
        if self.round.state != RoundState::Playing {
            return Some(logs);
        }
        let (fx, fy) = DIRS[self.players[pi].dir as usize];
        let tx = (self.players[pi].x / TILE).floor() as i32 + fx;
        let ty = (self.players[pi].y / TILE).floor() as i32 + fy;
        let Some(si) = self.stations.iter().position(|s| s.tx == tx && s.ty == ty) else {
            return Some(logs);
        };
        let now = self.now;
        let p = &mut self.players[pi];
        let st = &mut self.stations[si];
        match st.kind {
            Kind::Dispenser(food) => {
                if p.hand.is_none() {
                    p.hand = Some(food);
                }
            }
            Kind::Board => match (st.phase, p.hand) {
                (Phase::Idle, Some(f)) if matches!(f, Food::Veg | Food::Greens | Food::Loaf) => {
                    st.items = vec![f];
                    st.phase = Phase::Busy;
                    st.until = now + CHOP_SECS;
                    p.hand = None;
                    logs.push(format!("{} is chopping {}.", p.name, f.name()));
                }
                (Phase::Ready, None) => {
                    p.hand = st.items.pop();
                    st.items.clear();
                    st.phase = Phase::Idle;
                }
                _ => {}
            },
            Kind::Pot | Kind::Oven => match (st.phase, p.hand) {
                (Phase::Idle, Some(Food::ChoppedVeg)) if st.items.len() < POT_MAX => {
                    st.items.push(Food::ChoppedVeg);
                    p.hand = None;
                }
                (Phase::Idle, None) if st.items.len() >= POT_MIN => {
                    let secs = if st.kind == Kind::Pot { SOUP_SECS } else { ROAST_SECS };
                    st.phase = Phase::Busy;
                    st.until = now + secs;
                    let what = if st.kind == Kind::Pot { "soup" } else { "roasted vegetables" };
                    logs.push(format!("{} started the {what}.", p.name));
                }
                (Phase::Ready, None) => {
                    p.hand = st.items.pop();
                    st.items.clear();
                    st.phase = Phase::Idle;
                }
                _ => {}
            },
            Kind::Bowl => match (st.phase, p.hand) {
                (Phase::Idle, Some(f))
                    if matches!(f, Food::ChoppedGreens | Food::ChoppedVeg) && !st.items.contains(&f) =>
                {
                    st.items.push(f);
                    p.hand = None;
                    if st.items.len() == 2 {
                        st.items = vec![Food::Salad];
                        st.phase = Phase::Ready;
                        logs.push(format!("{} tossed a salad.", p.name));
                    }
                }
                (Phase::Ready, None) => {
                    p.hand = st.items.pop();
                    st.items.clear();
                    st.phase = Phase::Idle;
                }
                _ => {}
            },
            Kind::Seat(gi) => {
                let guest = &mut self.guests[gi];
                let Some(food) = p.hand.filter(|f| f.is_dish()) else {
                    return Some(logs);
                };
                match guest.wants.iter_mut().find(|w| w.food == food && w.state == WantState::Pending) {
                    Some(want) => {
                        want.state = WantState::Eating;
                        want.until = now + EAT_SECS;
                        p.hand = None;
                        logs.push(format!("{} brings {} to {}.", p.name, food.name(), guest.name));
                    }
                    None => logs.push(format!("{} does not need {} right now.", guest.name, food.name())),
                }
            }
        }
        Some(logs)
    }

    fn collides(&self, x: f32, y: f32) -> bool {
        // Player body is a small box around the feet point.
        let (hw, hh) = (5.0, 3.0);
        [(x - hw, y - hh), (x + hw, y - hh), (x - hw, y + hh), (x + hw, y + hh)]
            .iter()
            .any(|&(px, py)| self.map.solid((px / TILE).floor() as i32, (py / TILE).floor() as i32))
    }

    pub fn step(&mut self, dt: f64) -> Vec<String> {
        self.now += dt;
        let now = self.now;
        let mut logs = Vec::new();

        // Movement, authoritative on the server.
        for i in 0..self.players.len() {
            let (dx, dy) = self.players[i].input;
            let moving = dx != 0.0 || dy != 0.0;
            self.players[i].moving = moving;
            if !moving {
                continue;
            }
            let step = SPEED * dt as f32;
            let (x, y) = (self.players[i].x, self.players[i].y);
            if !self.collides(x + dx * step, y) {
                self.players[i].x = x + dx * step;
            }
            let (x, y) = (self.players[i].x, self.players[i].y);
            if !self.collides(x, y + dy * step) {
                self.players[i].y = y + dy * step;
            }
        }

        // Players who stopped sending input are gone.
        let mut gone = Vec::new();
        self.players.retain(|p| {
            if now - p.last_seen > IDLE_TIMEOUT {
                gone.push(p.name.clone());
                false
            } else {
                true
            }
        });
        for name in gone {
            logs.push(format!("{name} left the flat."));
        }

        // Station timers.
        for st in &mut self.stations {
            if st.phase == Phase::Busy && now >= st.until {
                st.phase = Phase::Ready;
                match st.kind {
                    Kind::Board => {
                        let f = st.items[0];
                        st.items = vec![raw_for_board(f).unwrap_or(f)];
                    }
                    Kind::Pot => st.items = vec![Food::Soup],
                    Kind::Oven => st.items = vec![Food::Roast],
                    _ => {}
                }
            }
        }

        // Guests finishing a bite.
        for g in &mut self.guests {
            for w in &mut g.wants {
                if w.state == WantState::Eating && now >= w.until {
                    w.state = WantState::Done;
                    self.round.served += 1;
                    logs.push(format!("{} has finished the {}.", g.name, w.food.name()));
                }
            }
        }

        // Round lifecycle.
        match self.round.state {
            RoundState::Playing => {
                if self.guests.iter().all(|g| g.done()) {
                    self.round.state = RoundState::Won;
                    self.round.ended = now;
                    logs.push("Everyone has eaten. Thanks for coming.".into());
                } else if now - self.round.started >= ROUND_SECS {
                    self.round.state = RoundState::Lost;
                    self.round.ended = now;
                    logs.push("The food has gone cold. The guests head home.".into());
                }
            }
            _ => {
                if now - self.round.ended >= RESET_DELAY {
                    self.start_round();
                    logs.push("A new evening starts. Four guests are at the table.".into());
                }
            }
        }

        logs
    }

    pub fn snapshot_json(&self) -> String {
        let time_left = match self.round.state {
            RoundState::Playing => (ROUND_SECS - (self.now - self.round.started)).max(0.0),
            _ => 0.0,
        };
        let stations: Vec<StationView> = self
            .stations
            .iter()
            .filter(|s| !matches!(s.kind, Kind::Dispenser(_) | Kind::Seat(_)))
            .map(|s| StationView {
                x: s.tx,
                y: s.ty,
                kind: s.kind,
                phase: s.phase,
                items: &s.items,
                left: if s.phase == Phase::Busy { (s.until - self.now).max(0.0) } else { 0.0 },
            })
            .collect();
        let guests: Vec<GuestView> = self
            .guests
            .iter()
            .map(|g| {
                let (sx, sy) = self
                    .stations
                    .iter()
                    .find(|s| s.kind == Kind::Seat(g.seat))
                    .map(|s| (s.tx, s.ty))
                    .unwrap_or((0, 0));
                GuestView { name: g.name, look: g.look, x: sx, y: sy, wants: &g.wants }
            })
            .collect();
        let snap = Snapshot {
            t: self.now,
            round: RoundView {
                number: self.round.number,
                state: self.round.state,
                time_left,
                served: self.round.served,
            },
            players: &self.players,
            guests,
            stations,
        };
        serde_json::to_string(&snap).unwrap_or_else(|_| "{}".into())
    }
}

#[derive(Serialize)]
struct Snapshot<'a> {
    t: f64,
    round: RoundView,
    players: &'a [Player],
    guests: Vec<GuestView<'a>>,
    stations: Vec<StationView<'a>>,
}

#[derive(Serialize)]
struct RoundView {
    number: u32,
    state: RoundState,
    time_left: f64,
    served: u32,
}

#[derive(Serialize)]
struct GuestView<'a> {
    name: &'static str,
    look: Look,
    x: i32,
    y: i32,
    wants: &'a [Want],
}

#[derive(Serialize)]
struct StationView<'a> {
    x: i32,
    y: i32,
    kind: Kind,
    phase: Phase,
    items: &'a [Food],
    left: f64,
}

#[cfg(test)]
mod tests {
    use super::*;

    fn look() -> Look {
        Look { skin: 0, hair_style: 0, hair_color: 0, shirt: 0, pants: 0, hat: 0 }
    }

    fn station_at(w: &World, tx: i32, ty: i32) -> usize {
        w.stations.iter().position(|s| s.tx == tx && s.ty == ty).unwrap()
    }

    // Advance time while the player keeps sending input, as a real client would.
    fn run(w: &mut World, id: &str, secs: f64) {
        let steps = (secs / TICK_SECS).ceil() as usize;
        for _ in 0..steps {
            let (dx, dy) = w.players.iter().find(|p| p.id == id).unwrap().input;
            w.set_input(id, dx, dy);
            w.step(TICK_SECS);
        }
    }

    // Stand the player on a tile facing a direction, without walking there.
    fn place(w: &mut World, id: &str, tx: f32, ty: f32, dir: u8) {
        let p = w.players.iter_mut().find(|p| p.id == id).unwrap();
        p.x = tx * TILE + TILE / 2.0;
        p.y = ty * TILE + TILE / 2.0;
        p.dir = dir;
    }

    #[test]
    fn stations_and_seats_are_found() {
        let w = World::new();
        assert_eq!(w.guests.len(), 4);
        assert_eq!(w.stations.iter().filter(|s| matches!(s.kind, Kind::Seat(_))).count(), 4);
    }

    #[test]
    fn soup_is_chopped_cooked_served() {
        let mut w = World::new();
        let id = w.join("Ola", look()).unwrap();
        // Dispense vegetables from the fridge at (9,1), standing at (9,2) facing up.
        place(&mut w, &id, 9.0, 2.0, 2);
        w.act(&id);
        assert_eq!(w.players[0].hand, Some(Food::Veg));
        // Board at (7,1): stand at (7,2) facing up.
        place(&mut w, &id, 7.0, 2.0, 2);
        w.act(&id);
        assert_eq!(w.players[0].hand, None);
        run(&mut w, &id, CHOP_SECS + 0.1);
        w.act(&id);
        assert_eq!(w.players[0].hand, Some(Food::ChoppedVeg));
        // Take it to the pot (5,1) twice to reach the minimum.
        place(&mut w, &id, 5.0, 2.0, 2);
        for _ in 0..2 {
            w.players[0].hand = Some(Food::ChoppedVeg);
            w.act(&id);
        }
        w.players[0].hand = None;
        w.act(&id);
        let pot = station_at(&w, 5, 1);
        assert_eq!(w.stations[pot].phase, Phase::Busy);
        run(&mut w, &id, SOUP_SECS + 0.1);
        assert_eq!(w.stations[pot].phase, Phase::Ready);
        w.act(&id);
        assert_eq!(w.players[0].hand, Some(Food::Soup));
    }

    #[test]
    fn a_seat_only_takes_a_wanted_dish() {
        let mut w = World::new();
        let id = w.join("Ola", look()).unwrap();
        let wanted = w.guests[0].wants[0].food;
        let unwanted = [Food::Soup, Food::Roast, Food::Bread, Food::Salad]
            .into_iter()
            .find(|f| !w.guests[0].wants.iter().any(|x| x.food == *f))
            .unwrap();
        let seat = w.stations.iter().find(|s| s.kind == Kind::Seat(0)).unwrap();
        let (sx, sy) = (seat.tx, seat.ty);
        place(&mut w, &id, sx as f32, sy as f32 + 1.0, 2);
        w.players[0].hand = Some(unwanted);
        w.act(&id);
        assert_eq!(w.guests[0].wants[0].state, WantState::Pending);
        assert_eq!(w.players[0].hand, Some(unwanted));
        w.players[0].hand = Some(wanted);
        w.act(&id);
        assert_eq!(w.players[0].hand, None);
        let want = w.guests[0].wants.iter().find(|x| x.food == wanted).unwrap();
        assert_eq!(want.state, WantState::Eating);
    }

    #[test]
    fn the_round_is_won_when_everyone_has_eaten() {
        let mut w = World::new();
        let id = w.join("Ola", look()).unwrap();
        for g in &mut w.guests {
            for want in &mut g.wants {
                want.state = WantState::Eating;
                want.until = 0.5;
            }
        }
        run(&mut w, &id, 1.0);
        assert_eq!(w.round.state, RoundState::Won);
        assert_eq!(w.round.served, 8);
    }

    #[test]
    fn players_cannot_walk_through_walls() {
        let mut w = World::new();
        let id = w.join("Ola", look()).unwrap();
        w.set_input(&id, 0.0, -1.0);
        run(&mut w, &id, 26.0);
        // The wall at row 7 keeps the player out of the kitchen except through the door.
        assert!(w.players[0].y / TILE >= 8.0);
    }
}
