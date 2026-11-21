use std::sync::Mutex;

use actix_web::{
    HttpResponse, Responder, get, post,
    web::{self, Bytes},
};
use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;

use crate::world::{JoinError, Look, World};

pub struct AppState {
    pub world: Mutex<World>,
    pub events: broadcast::Sender<String>,
}

impl AppState {
    pub fn new() -> Self {
        let (events, _) = broadcast::channel(256);
        Self { world: Mutex::new(World::new()), events }
    }

    // Logs go out as their own SSE event so clients can show them as they happen.
    pub fn send_logs(&self, logs: Vec<String>) {
        for line in logs {
            let data = serde_json::json!({ "text": line }).to_string();
            let _ = self.events.send(format!("event: log\ndata: {data}\n\n"));
        }
    }
}

#[derive(Deserialize)]
struct JoinReq {
    name: String,
    look: Look,
}

#[derive(Serialize)]
struct JoinRes {
    id: String,
}

#[derive(Deserialize)]
struct InputReq {
    id: String,
    dx: f32,
    dy: f32,
}

#[derive(Deserialize)]
struct IdReq {
    id: String,
}

#[get("/api/map")]
async fn map(state: web::Data<AppState>) -> impl Responder {
    web::Json(state.world.lock().unwrap().map.view())
}

#[post("/api/join")]
async fn join(state: web::Data<AppState>, body: web::Json<JoinReq>) -> impl Responder {
    let result = {
        let mut world = state.world.lock().unwrap();
        let joined = world.join(&body.name, body.look);
        let name = body.name.trim().to_string();
        joined.map(|id| (id, name))
    };
    match result {
        Ok((id, name)) => {
            state.send_logs(vec![format!("{} came in.", if name.is_empty() { "Friend" } else { &name })]);
            HttpResponse::Ok().json(JoinRes { id })
        }
        Err(JoinError::Full) => HttpResponse::Conflict().body("The flat is full. Try again soon."),
    }
}

#[post("/api/input")]
async fn input(state: web::Data<AppState>, body: web::Json<InputReq>) -> impl Responder {
    let ok = state.world.lock().unwrap().set_input(&body.id, body.dx, body.dy);
    if ok { HttpResponse::NoContent().finish() } else { HttpResponse::NotFound().finish() }
}

#[post("/api/action")]
async fn action(state: web::Data<AppState>, body: web::Json<IdReq>) -> impl Responder {
    let logs = state.world.lock().unwrap().act(&body.id);
    match logs {
        Some(logs) => {
            state.send_logs(logs);
            HttpResponse::NoContent().finish()
        }
        None => HttpResponse::NotFound().finish(),
    }
}

#[post("/api/leave")]
async fn leave(state: web::Data<AppState>, body: web::Json<IdReq>) -> impl Responder {
    let logs = state.world.lock().unwrap().leave(&body.id);
    state.send_logs(logs);
    HttpResponse::NoContent().finish()
}

#[get("/api/events")]
async fn event_stream(state: web::Data<AppState>) -> impl Responder {
    let rx = state.events.subscribe();
    let stream = futures_util::stream::unfold(rx, |mut rx| async move {
        loop {
            match rx.recv().await {
                Ok(frame) => return Some((Ok::<Bytes, actix_web::Error>(Bytes::from(frame)), rx)),
                Err(broadcast::error::RecvError::Lagged(_)) => continue,
                Err(broadcast::error::RecvError::Closed) => return None,
            }
        }
    });
    HttpResponse::Ok()
        .content_type("text/event-stream")
        .insert_header(("Cache-Control", "no-cache"))
        .insert_header(("X-Accel-Buffering", "no"))
        .streaming(stream)
}

pub fn configure(cfg: &mut web::ServiceConfig) {
    cfg.service(map)
        .service(join)
        .service(input)
        .service(action)
        .service(leave)
        .service(event_stream);
}
