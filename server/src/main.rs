mod api;
mod map;
mod world;

use std::env;
use std::sync::Arc;
use std::time::Duration;

use actix_files::Files;
use actix_web::{App, HttpServer, web};

use api::AppState;
use world::TICK_SECS;

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    env_logger::init();

    let port: u16 = env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let bind = env::var("BIND_ADDRESS").unwrap_or_else(|_| "127.0.0.1".into());
    let static_dir = env::var("STATIC_DIR").unwrap_or_else(|_| "static".into());

    let state = Arc::new(AppState::new());
    spawn_tick(state.clone());

    let data = web::Data::from(state);
    log::info!("serving on http://{bind}:{port} (static: {static_dir})");
    HttpServer::new(move || {
        App::new()
            .app_data(data.clone())
            .configure(api::configure)
            .service(Files::new("/", &static_dir).index_file("index.html"))
    })
    .bind((bind, port))?
    .run()
    .await
}

// One simulation loop for everyone. Each tick advances the world and pushes a
// state snapshot to every connected client.
fn spawn_tick(state: Arc<AppState>) {
    actix_web::rt::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs_f64(TICK_SECS));
        loop {
            interval.tick().await;
            let (snapshot, logs) = {
                let mut world = state.world.lock().unwrap();
                let logs = world.step(TICK_SECS);
                (world.snapshot_json(), logs)
            };
            state.send_logs(logs);
            let _ = state.events.send(format!("event: state\ndata: {snapshot}\n\n"));
        }
    });
}
