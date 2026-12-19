use std::cell::{Cell, RefCell};
use std::collections::VecDeque;
use std::future::poll_fn;
use std::sync::{Arc, Mutex};
use std::task::Waker;
use std::{rc::Rc, task::Poll};

use eframe::egui;
use hmi_design_system::{Density, DesignTokens, apply_theme};
use serde::Deserialize;
use signalr_client::SignalRClient;
use wasm_bindgen::{JsCast, prelude::*};

mod ui;

const TAG_NAME: &str = "WTG01.ActivePower";
const HISTORY_LIMIT: usize = 120;
const WTG01_RATED_POWER_KW: f64 = 3_600.0;
const ROTOR_MAX_ANGULAR_SPEED: f32 = 3.5;
const MAX_ROTOR_FRAME_DELTA: f32 = 0.1;

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TagValue {
    name: String,
    value: Option<f64>,
    unit: String,
    quality: String,
    reason: String,
    source_timestamp: Option<String>,
    received_timestamp: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TagSnapshot {
    sequence: u64,
    tags: Vec<TagValue>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TagChangeMessage {
    sequence: u64,
    tag: TagValue,
}

#[derive(Default)]
struct TelemetryState {
    session_started: bool,
    connection_error: Option<String>,
    snapshot_loaded: bool,
    snapshot_refreshing: bool,
    sequence: u64,
    tag: Option<TagValue>,
    pending: Vec<TagChangeMessage>,
    history: VecDeque<f64>,
}

impl TelemetryState {
    fn apply_change(&mut self, message: TagChangeMessage) {
        if message.sequence <= self.sequence || message.tag.name != TAG_NAME {
            return;
        }

        self.sequence = message.sequence;
        self.push_value(message.tag.value);
        self.tag = Some(message.tag);
    }

    fn push_value(&mut self, value: Option<f64>) {
        if let Some(value) = value {
            self.history.push_back(value);
            if self.history.len() > HISTORY_LIMIT {
                self.history.pop_front();
            }
        }
    }

    fn apply_snapshot(&mut self, snapshot: TagSnapshot) {
        self.sequence = snapshot.sequence;
        self.tag = snapshot.tags.into_iter().find(|tag| tag.name == TAG_NAME);
        self.history.clear();
        self.push_value(self.tag.as_ref().and_then(|tag| tag.value));
        self.snapshot_loaded = true;
        self.snapshot_refreshing = false;

        self.apply_pending_changes();
    }

    fn apply_pending_changes(&mut self) {
        let mut pending = std::mem::take(&mut self.pending);
        pending.sort_by_key(|message| message.sequence);
        for message in pending {
            self.apply_change(message);
        }
    }
}

#[derive(Clone)]
struct SharedState {
    telemetry: Arc<Mutex<TelemetryState>>,
    repaint: egui::Context,
    resume_signal: ResumeSignal,
}

#[derive(Clone)]
struct ResumeSignal {
    generation: Rc<Cell<u64>>,
    waker: Rc<RefCell<Option<Waker>>>,
}

impl ResumeSignal {
    fn install() -> Self {
        let signal = Self {
            generation: Rc::new(Cell::new(0)),
            waker: Rc::new(RefCell::new(None)),
        };
        let generation = Rc::clone(&signal.generation);
        let waker = Rc::clone(&signal.waker);
        let callback = Closure::<dyn FnMut(web_sys::Event)>::new(move |_| {
            generation.set(generation.get().wrapping_add(1));
            if let Some(waker) = waker.borrow_mut().take() {
                waker.wake();
            }
        });

        if let Some(window) = web_sys::window() {
            if let Some(document) = window.document() {
                let _ = document.add_event_listener_with_callback(
                    "visibilitychange",
                    callback.as_ref().unchecked_ref(),
                );
            }
            let _ =
                window.add_event_listener_with_callback("focus", callback.as_ref().unchecked_ref());
            let _ = window
                .add_event_listener_with_callback("pageshow", callback.as_ref().unchecked_ref());
        }
        callback.forget();
        signal
    }

    async fn wait_for_resume(&self) {
        loop {
            let generation = self.generation.get();
            poll_fn(|context| {
                if self.generation.get() != generation {
                    Poll::Ready(())
                } else {
                    *self.waker.borrow_mut() = Some(context.waker().clone());
                    Poll::Pending
                }
            })
            .await;

            if web_sys::window()
                .and_then(|window| window.document())
                .is_some_and(|document| !document.hidden())
            {
                return;
            }
        }
    }
}

struct HmiApp {
    telemetry: Arc<Mutex<TelemetryState>>,
    design_tokens: DesignTokens,
    screen: ui::Screen,
    rotor_angle: f32,
    selected_sld_equipment: Option<ui::SldEquipment>,
}

impl HmiApp {
    fn new(context: &eframe::CreationContext<'_>) -> Self {
        let design_tokens = DesignTokens::for_density(Density::Standard);
        context.egui_ctx.set_visuals(egui::Visuals::light());
        apply_theme(&context.egui_ctx, &design_tokens);
        let telemetry = Arc::new(Mutex::new(TelemetryState::default()));
        let shared = SharedState {
            telemetry: Arc::clone(&telemetry),
            repaint: context.egui_ctx.clone(),
            resume_signal: ResumeSignal::install(),
        };
        start_telemetry(shared);
        Self {
            telemetry,
            design_tokens,
            screen: ui::Screen::Overview,
            rotor_angle: 0.0,
            selected_sld_equipment: None,
        }
    }
}

impl eframe::App for HmiApp {
    fn clear_color(&self, _visuals: &egui::Visuals) -> [f32; 4] {
        self.design_tokens.colors.canvas.to_normalized_gamma_f32()
    }

    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let compact_layout = ui.available_width() < self.design_tokens.shell.compact_breakpoint;
        let Ok(state) = self.telemetry.lock() else {
            ui.heading("Telemetry state unavailable");
            return;
        };

        let header_view = ui::HeaderView {
            context: "Wind Farm Operations",
            connection: if state.session_started {
                ui::StatusView {
                    label: "SignalR session established",
                    tone: ui::StatusTone::Normal,
                }
            } else {
                ui::StatusView {
                    label: "SignalR not connected",
                    tone: ui::StatusTone::Warning,
                }
            },
        };

        egui::Panel::top("app-header")
            .exact_size(self.design_tokens.shell.header_height)
            .show(ui, |ui| ui::header(ui, &header_view, &self.design_tokens));

        let navigation = if compact_layout {
            egui::Panel::top("compact-navigation").show(ui, |ui| {
                ui::navigation(ui, self.screen, true, &self.design_tokens)
            })
        } else {
            egui::Panel::left("primary-navigation")
                .resizable(false)
                .exact_size(self.design_tokens.shell.navigation_width)
                .show(ui, |ui| {
                    ui::navigation(ui, self.screen, false, &self.design_tokens)
                })
        };
        if let Some(screen) = navigation.inner {
            self.screen = screen;
        }

        if let Some(error) = &state.connection_error {
            ui.colored_label(egui::Color32::LIGHT_RED, error);
        }

        if self.screen == ui::Screen::Substation {
            if let Some(action) =
                ui::sld_screen(ui, self.selected_sld_equipment, &self.design_tokens)
            {
                match action {
                    ui::SldAction::Select(equipment) => {
                        self.selected_sld_equipment = Some(equipment);
                    }
                    ui::SldAction::Clear => self.selected_sld_equipment = None,
                }
            }
            return;
        }

        if !state.snapshot_loaded {
            ui.heading(self.screen.title());
            ui.label("Loading telemetry snapshot…");
            ui.ctx()
                .request_repaint_after(std::time::Duration::from_millis(100));
            return;
        }

        let tag = state.tag.as_ref();
        let quality_label = tag.map(|tag| tag.quality.as_str()).unwrap_or("Unknown");
        let quality_reason = tag.map(|tag| tag.reason.as_str()).unwrap_or("No data");
        let last_received = tag
            .and_then(|tag| tag.received_timestamp.as_deref())
            .unwrap_or("—");
        let source_time = tag
            .and_then(|tag| tag.source_timestamp.as_deref())
            .unwrap_or("—");
        let telemetry_value = tag
            .and_then(|tag| tag.value.map(|value| format!("{value:.2} {}", tag.unit)))
            .unwrap_or_else(|| "No data".to_owned());
        let tag_name = tag.map(|tag| tag.name.as_str()).unwrap_or(TAG_NAME);
        let quality_view = ui::StatusView {
            label: quality_label,
            tone: quality_tone(tag.map(|tag| tag.quality.as_str())),
        };
        let active_power_value = tag
            .and_then(|tag| tag.value.map(|value| format!("{value:.0}")))
            .unwrap_or_else(|| "No data".to_owned());
        let active_power_unit = tag.map(|tag| tag.unit.as_str()).unwrap_or("");
        let frame_delta = ui
            .ctx()
            .input(|input| input.unstable_dt)
            .clamp(0.0, MAX_ROTOR_FRAME_DELTA);
        // Visual proxy: WTG-01 active power scales rotor speed; it is not a turbine dynamics model.
        let rotor_speed = tag
            .filter(|tag| tag.quality == "Good")
            .and_then(|tag| tag.value)
            .map(|power_kw| {
                (power_kw.max(0.0) / WTG01_RATED_POWER_KW).min(1.0) as f32 * ROTOR_MAX_ANGULAR_SPEED
            })
            .unwrap_or(0.0);
        self.rotor_angle =
            (self.rotor_angle + frame_delta * rotor_speed).rem_euclid(std::f32::consts::TAU);
        let turbines = [
            ui::TurbineCardView {
                title: "WTG-01 · Active power",
                value: &active_power_value,
                unit: active_power_unit,
                quality: quality_view,
                rotor_angle: self.rotor_angle,
            },
            ui::TurbineCardView {
                title: "WTG-02 · Active power",
                value: "—",
                unit: "",
                quality: ui::StatusView {
                    label: "No live tag",
                    tone: ui::StatusTone::Critical,
                },
                rotor_angle: 0.0,
            },
            ui::TurbineCardView {
                title: "WTG-03 · Active power",
                value: "—",
                unit: "",
                quality: ui::StatusView {
                    label: "No live tag",
                    tone: ui::StatusTone::Critical,
                },
                rotor_angle: 0.0,
            },
            ui::TurbineCardView {
                title: "WTG-04 · Active power",
                value: "—",
                unit: "",
                quality: ui::StatusView {
                    label: "No live tag",
                    tone: ui::StatusTone::Critical,
                },
                rotor_angle: 0.0,
            },
        ];
        let overview_view = ui::OverviewView { turbines };
        let telemetry_view = ui::TelemetryView {
            tag_name,
            value: &telemetry_value,
            quality: ui::StatusView {
                label: quality_view.label,
                tone: quality_view.tone,
            },
            quality_reason,
            source_time,
            received_time: last_received,
            sequence: state.sequence,
            samples: &state.history,
        };

        match self.screen {
            ui::Screen::Overview => ui::overview(ui, &overview_view, None, &self.design_tokens),
            ui::Screen::Telemetry => ui::telemetry(ui, &telemetry_view, &self.design_tokens),
            ui::Screen::Substation => unreachable!("Substation screen is rendered above"),
        }
    }
}

fn quality_tone(quality: Option<&str>) -> ui::StatusTone {
    match quality {
        Some("Good") => ui::StatusTone::Normal,
        Some("Uncertain") => ui::StatusTone::Warning,
        Some("Bad") => ui::StatusTone::Critical,
        _ => ui::StatusTone::Neutral,
    }
}

fn start_telemetry(shared: SharedState) {
    wasm_bindgen_futures::spawn_local(async move {
        let Some(window) = web_sys::window() else {
            set_connection_error(&shared, "Browser window is unavailable".to_owned());
            return;
        };
        let location = window.location();
        let (Ok(host), Ok(port), Ok(protocol), Ok(origin)) = (
            location.hostname(),
            location.port(),
            location.protocol(),
            location.origin(),
        ) else {
            set_connection_error(&shared, "Could not read the browser origin".to_owned());
            return;
        };

        let port_number = port.parse::<i32>().ok();
        let secure = protocol == "https:";
        loop {
            let connection =
                SignalRClient::connect_with(&host, "hubs/telemetry", |configuration| {
                    if let Some(port) = port_number {
                        configuration.with_port(port);
                    }
                    if secure {
                        configuration.secure();
                    } else {
                        configuration.unsecure();
                    }
                })
                .await;

            let mut client = match connection {
                Ok(client) => client,
                Err(error) => {
                    set_connection_error(&shared, error);
                    shared.resume_signal.wait_for_resume().await;
                    continue;
                }
            };

            if let Ok(mut state) = shared.telemetry.lock() {
                state.session_started = true;
                state.connection_error = None;
                state.snapshot_refreshing = true;
                state.pending.clear();
            }
            shared.repaint.request_repaint();

            let event_shared = shared.clone();
            let handler = client.register("TagChanged".to_owned(), move |context| {
                let Ok(message) = context.argument::<TagChangeMessage>(0) else {
                    return;
                };
                if let Ok(mut state) = event_shared.telemetry.lock() {
                    if state.snapshot_refreshing {
                        state.pending.push(message);
                    } else {
                        state.apply_change(message);
                    }
                }
                event_shared.repaint.request_repaint();
            });

            let response =
                ehttp::fetch_async(ehttp::Request::get(format!("{origin}/api/v1/tags"))).await;
            match response {
                Ok(response) if response.status == 200 => {
                    match serde_json::from_slice::<TagSnapshot>(&response.bytes) {
                        Ok(snapshot) => {
                            if let Ok(mut state) = shared.telemetry.lock() {
                                state.apply_snapshot(snapshot);
                            }
                            shared.repaint.request_repaint();
                        }
                        Err(error) => {
                            finish_snapshot_refresh(&shared);
                            set_error(&shared, format!("Invalid telemetry snapshot: {error}"));
                        }
                    }
                }
                Ok(response) => {
                    finish_snapshot_refresh(&shared);
                    set_error(
                        &shared,
                        format!("Snapshot request returned HTTP {}", response.status),
                    );
                }
                Err(error) => {
                    finish_snapshot_refresh(&shared);
                    set_error(&shared, format!("Snapshot request failed: {error}"));
                }
            }

            shared.resume_signal.wait_for_resume().await;
            if let Ok(mut state) = shared.telemetry.lock() {
                state.session_started = false;
                state.connection_error = Some("Reconnecting after browser resume".to_owned());
            }
            shared.repaint.request_repaint();
            client.disconnect();
            drop(handler);
        }
    });
}

fn finish_snapshot_refresh(shared: &SharedState) {
    if let Ok(mut state) = shared.telemetry.lock() {
        state.snapshot_refreshing = false;
        state.apply_pending_changes();
    }
}

fn set_connection_error(shared: &SharedState, error: String) {
    if let Ok(mut state) = shared.telemetry.lock() {
        state.session_started = false;
        state.connection_error = Some(error);
    }
    shared.repaint.request_repaint();
}

fn set_error(shared: &SharedState, error: String) {
    if let Ok(mut state) = shared.telemetry.lock() {
        state.connection_error = Some(error);
    }
    shared.repaint.request_repaint();
}

#[wasm_bindgen(start)]
pub fn start() -> Result<(), JsValue> {
    let runner = eframe::WebRunner::new();
    wasm_bindgen_futures::spawn_local(async move {
        let canvas = web_sys::window()
            .and_then(|window| window.document())
            .and_then(|document| document.get_element_by_id("the_canvas_id"))
            .and_then(|element| element.dyn_into::<web_sys::HtmlCanvasElement>().ok());
        let Some(canvas) = canvas else {
            web_sys::console::error_1(&"HMI canvas element was not found".into());
            return;
        };

        if let Err(error) = runner
            .start(
                canvas,
                eframe::WebOptions::default(),
                Box::new(|context| Ok(Box::new(HmiApp::new(context)))),
            )
            .await
        {
            web_sys::console::error_1(&format!("Failed to start HMI: {error:?}").into());
        }
    });
    Ok(())
}
