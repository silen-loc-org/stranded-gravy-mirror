use serde::Serialize;

pub const WIDTH: usize = 24;
pub const HEIGHT: usize = 17;
pub const TILE: f32 = 16.0;

// Legend. Walkable floor: '.' wood, 'k' kitchen tile, 'R' rug.
// Solid furniture and stations are listed in `is_solid`.
//   '#' wall        'w' window      C counter     I island
//   G greens crate  L bread shelf   F fridge      Z sink
//   S pot on stove  O oven          B cutting board  N salad bowl
//   T table         c chair         K cabinet     p plant
//   V couch         Q coffee table
const ROWS: [&str; HEIGHT] = [
    "####ww######ww##########",
    "#GLZCSOBNF#............#",
    "#kkkkkkkkk#....c.c.....#",
    "#kkkkkkkkk#...TTTTT....#",
    "#kkIIkkkkk#...TTTTT....#",
    "#kkkkkkkkk#....c.c..p..#",
    "#kkkkkkkkk#.p.........p#",
    "####.###########.#######",
    "#p...................KK#",
    "#..VVVV................#",
    "#........RRRRRRRR......#",
    "#........RRQQRRRR......#",
    "#........RRRRRRRR......#",
    "#........RRRRRRRR......#",
    "#....................p.#",
    "#........KKK..........p#",
    "########################",
];

pub fn is_solid(c: u8) -> bool {
    matches!(
        c,
        b'#' | b'w' | b'C' | b'I' | b'G' | b'L' | b'Z' | b'S' | b'O' | b'B' | b'N' | b'F' | b'T' | b'c' | b'K' | b'p' | b'V' | b'Q'
    )
}

pub struct Map {
    rows: Vec<Vec<u8>>,
}

#[derive(Serialize)]
pub struct MapView {
    pub width: usize,
    pub height: usize,
    pub tile: f32,
    pub rows: Vec<String>,
}

impl Map {
    pub fn new() -> Self {
        let rows: Vec<Vec<u8>> = ROWS.iter().map(|r| r.as_bytes().to_vec()).collect();
        Self { rows }
    }

    pub fn char_at(&self, tx: i32, ty: i32) -> u8 {
        if tx < 0 || ty < 0 || tx as usize >= WIDTH || ty as usize >= HEIGHT {
            return b'#';
        }
        self.rows[ty as usize][tx as usize]
    }

    pub fn solid(&self, tx: i32, ty: i32) -> bool {
        is_solid(self.char_at(tx, ty))
    }

    pub fn view(&self) -> MapView {
        MapView {
            width: WIDTH,
            height: HEIGHT,
            tile: TILE,
            rows: ROWS.iter().map(|r| r.to_string()).collect(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rows_have_the_right_shape() {
        assert_eq!(ROWS.len(), HEIGHT);
        for (i, row) in ROWS.iter().enumerate() {
            assert_eq!(row.len(), WIDTH, "row {i} has the wrong width");
        }
    }

    #[test]
    fn there_are_four_seats() {
        let seats = ROWS.iter().flat_map(|r| r.chars()).filter(|&c| c == 'c').count();
        assert_eq!(seats, 4);
    }
}
