use std::collections::VecDeque;

use crate::egui;
use egui::{Align, Color32, Layout, RichText};
use egui_plot::{Line, Plot, PlotPoints};
use hmi_design_system::{Card, DesignTokens, Page, Space, row, stack};

use crate::HISTORY_LIMIT;

mod sld;
mod tokens;

pub(super) use sld::{SldAction, SldEquipment};
pub(super) fn sld_screen(
    ui: &mut egui::Ui,
    selected: Option<SldEquipment>,
    design_tokens: &DesignTokens,
) -> Option<SldAction> {
    sld::screen(ui, selected, design_tokens)
}

#[derive(Clone, Copy)]
pub(super) enum StatusTone {
    Neutral,
    Normal,
    Warning,
    Critical,
}

#[derive(Clone, Copy)]
pub(super) struct StatusView<'a> {
    pub(super) label: &'a str,
    pub(super) tone: StatusTone,
}

pub(super) struct HeaderView<'a> {
    pub(super) context: &'a str,
    pub(super) connection: StatusView<'a>,
}

pub(super) struct TurbineCardView<'a> {
    pub(super) title: &'a str,
    pub(super) value: &'a str,
    pub(super) unit: &'a str,
    pub(super) quality: StatusView<'a>,
    pub(super) rotor_angle: f32,
}

pub(super) struct OverviewView<'a> {
    pub(super) turbines: [TurbineCardView<'a>; 4],
}

pub(super) struct TelemetryView<'a> {
    pub(super) tag_name: &'a str,
    pub(super) value: &'a str,
    pub(super) quality: StatusView<'a>,
    pub(super) quality_reason: &'a str,
    pub(super) source_time: &'a str,
    pub(super) received_time: &'a str,
    pub(super) sequence: u64,
    pub(super) samples: &'a VecDeque<f64>,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum Screen {
    Overview,
    Telemetry,
    Substation,
}

impl Screen {
    pub(super) fn title(self) -> &'static str {
        match self {
            Self::Overview => "Plant overview",
            Self::Telemetry => "Telemetry",
            Self::Substation => "Substation",
        }
    }
}

pub(super) fn header(ui: &mut egui::Ui, view: &HeaderView<'_>, design_tokens: &DesignTokens) {
    egui::Frame::default()
        .fill(design_tokens.colors.panel)
        .inner_margin(egui::Margin::symmetric(
            design_tokens.shell.header_padding_horizontal,
            design_tokens.shell.header_padding_vertical,
        ))
        .show(ui, |ui| {
            ui.horizontal_centered(|ui| {
                ui.label(
                    RichText::new("SCADA LAB")
                        .size(design_tokens.typography.brand)
                        .strong()
                        .color(design_tokens.colors.text_primary),
                );
                ui.separator();
                ui.label(RichText::new(view.context).color(design_tokens.colors.text_secondary));

                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    status_indicator(ui, &view.connection, design_tokens);
                });
            });
        });
}

pub(super) fn navigation(
    ui: &mut egui::Ui,
    active_screen: Screen,
    compact: bool,
    design_tokens: &DesignTokens,
) -> Option<Screen> {
    let mut selected = None;
    if compact {
        ui.horizontal_wrapped(|ui| {
            if navigation_item(ui, active_screen == Screen::Overview, "▦", "Overview") {
                selected = Some(Screen::Overview);
            }
            if navigation_item(ui, active_screen == Screen::Telemetry, "◷", "Telemetry") {
                selected = Some(Screen::Telemetry);
            }
            if navigation_item(ui, active_screen == Screen::Substation, "⌁", "Substation") {
                selected = Some(Screen::Substation);
            }
        });
    } else {
        ui.add_space(design_tokens.spacing.lg);
        ui.label(
            RichText::new("WORKSPACE")
                .small()
                .color(design_tokens.colors.text_muted),
        );
        ui.add_space(design_tokens.spacing.sm);

        if navigation_item(ui, active_screen == Screen::Overview, "▦", "Overview") {
            selected = Some(Screen::Overview);
        }
        if navigation_item(ui, active_screen == Screen::Telemetry, "◷", "Telemetry") {
            selected = Some(Screen::Telemetry);
        }
        if navigation_item(ui, active_screen == Screen::Substation, "⌁", "Substation") {
            selected = Some(Screen::Substation);
        }

        ui.add_space(design_tokens.spacing.xl);
        ui.separator();
        ui.add_space(design_tokens.spacing.sm);
        ui.label(
            RichText::new("PROTOTYPE")
                .small()
                .color(design_tokens.colors.text_muted),
        );
        ui.label(RichText::new("One live turbine tag").small());
    }
    selected
}

fn navigation_item(ui: &mut egui::Ui, selected: bool, icon: &str, title: &str) -> bool {
    ui.selectable_label(selected, format!("{icon}   {title}"))
        .clicked()
}

pub(super) fn overview(
    ui: &mut egui::Ui,
    view: &OverviewView<'_>,
    rotor_image: Option<&egui::TextureHandle>,
    design_tokens: &DesignTokens,
) {
    Page::new(design_tokens).show(ui, |ui| {
        stack(ui, design_tokens, Space::Xs, |ui| {
            ui.heading("Plant overview");
            ui.label("Live operating snapshot · WTG01");
        });
        ui.columns(tokens::OVERVIEW_CARD_COLUMNS, |columns| {
            for (column, turbine) in columns.iter_mut().zip(&view.turbines) {
                turbine_card(column, turbine, rotor_image, design_tokens);
            }
        });
        ui.label(
            RichText::new("Only WTG-01 is connected; the other cards are layout placeholders.")
                .small()
                .color(design_tokens.colors.text_muted),
        );
    });
}

pub(super) fn telemetry(ui: &mut egui::Ui, view: &TelemetryView<'_>, design_tokens: &DesignTokens) {
    Page::new(design_tokens).show(ui, |ui| {
        stack(ui, design_tokens, Space::Xs, |ui| {
            ui.heading("Telemetry");
            ui.label("Tag value, quality and timestamps from the SCADA snapshot and live stream.");
        });

        Card::new(design_tokens).show(ui, |ui| {
            ui.set_min_height(tokens::TELEMETRY_DETAILS_MIN_HEIGHT);
            row(ui, design_tokens, Space::Md, |ui| {
                ui.vertical(|ui| {
                    ui.label(RichText::new(view.tag_name).strong());
                    ui.heading(view.value);
                    ui.label(format!(
                        "Quality: {} ({})",
                        view.quality.label, view.quality_reason
                    ));
                });
                ui.separator();
                ui.vertical(|ui| {
                    ui.label(format!("Source time: {}", view.source_time));
                    ui.label(format!("Received time: {}", view.received_time));
                    ui.label(format!("Sequence: {}", view.sequence));
                });
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    status_badge(ui, &view.quality, design_tokens);
                });
            });
        });

        stack(ui, design_tokens, Space::Sm, |ui| {
            ui.heading("Recent active power");
            render_trend(
                ui,
                view.samples,
                "telemetry-active-power-trend",
                tokens::TELEMETRY_TREND_HEIGHT,
            );
        });
    });
}

fn turbine_card(
    ui: &mut egui::Ui,
    view: &TurbineCardView<'_>,
    rotor_image: Option<&egui::TextureHandle>,
    design_tokens: &DesignTokens,
) {
    Card::new(design_tokens).show(ui, |ui| {
        ui.set_width(ui.available_width());
        ui.set_min_height(tokens::OVERVIEW_CARD_MIN_HEIGHT);

        stack(ui, design_tokens, Space::Sm, |ui| {
            ui.label(
                RichText::new(view.title)
                    .size(15.0)
                    .color(design_tokens.colors.text_secondary),
            );

            row(ui, design_tokens, Space::Xs, |ui| {
                ui.vertical(|ui| {
                    row(ui, design_tokens, Space::Xs, |ui| {
                        ui.label(
                            RichText::new(view.value)
                                .size(tokens::FONT_TURBINE_VALUE)
                                .strong()
                                .color(design_tokens.colors.text_primary),
                        );
                        ui.label(
                            RichText::new(view.unit)
                                .size(tokens::FONT_METRIC_VALUE)
                                .strong()
                                .color(design_tokens.colors.text_primary),
                        );
                    });
                    ui.label(
                        RichText::new(format!("Quality: {}", view.quality.label.to_uppercase()))
                            .color(tone_color(view.quality.tone, design_tokens)),
                    );
                });
            });

            ui.with_layout(Layout::right_to_left(Align::Min), |ui| {
                turbine_symbol(ui, view.rotor_angle, rotor_image);
            });
        });
    });
}

fn turbine_symbol(ui: &mut egui::Ui, rotor_angle: f32, rotor_image: Option<&egui::TextureHandle>) {
    let (rect, _) = ui.allocate_exact_size(
        egui::vec2(tokens::TURBINE_SYMBOL_WIDTH, tokens::TURBINE_SYMBOL_HEIGHT),
        egui::Sense::hover(),
    );
    let painter = ui.painter_at(rect);
    let hub = egui::pos2(rect.center().x, rect.top() + 28.0);
    let tower_bottom = rect.bottom() - 4.0;

    painter.add(egui::Shape::convex_polygon(
        vec![
            egui::pos2(hub.x - 5.0, hub.y + 6.0),
            egui::pos2(hub.x + 5.0, hub.y + 6.0),
            egui::pos2(hub.x + 16.0, tower_bottom),
            egui::pos2(hub.x - 16.0, tower_bottom),
        ],
        tokens::TURBINE_TOWER,
        egui::Stroke::NONE,
    ));

    painter.line_segment(
        [
            egui::pos2(hub.x - 8.0, hub.y),
            egui::pos2(hub.x + 8.0, hub.y),
        ],
        egui::Stroke::new(5.0, tokens::TURBINE_ROTOR),
    );

    if let Some(image) = rotor_image {
        let rotor_rect = egui::Rect::from_center_size(
            hub,
            egui::Vec2::splat(tokens::TURBINE_ROTOR_RADIUS * 2.0),
        );
        ui.put(
            rotor_rect,
            egui::Image::new(image)
                .fit_to_exact_size(rotor_rect.size())
                .rotate(rotor_angle, egui::Vec2::splat(0.5)),
        );
    } else {
        for blade in 0..3 {
            let angle = rotor_angle - std::f32::consts::FRAC_PI_2
                + blade as f32 * std::f32::consts::TAU / 3.0;
            let tip = hub + egui::Vec2::angled(angle) * tokens::TURBINE_ROTOR_RADIUS;
            painter.line_segment([hub, tip], egui::Stroke::new(9.0, tokens::TURBINE_ROTOR));
        }
    }

    painter.circle_filled(hub, 6.0, tokens::TURBINE_ROTOR);
    ui.ctx()
        .request_repaint_after(std::time::Duration::from_millis(33));
}

fn status_indicator(ui: &mut egui::Ui, status: &StatusView<'_>, design_tokens: &DesignTokens) {
    ui.colored_label(
        tone_color(status.tone, design_tokens),
        format!("● {}", status.label),
    );
}

fn status_badge(ui: &mut egui::Ui, status: &StatusView<'_>, design_tokens: &DesignTokens) {
    let color = tone_color(status.tone, design_tokens);
    egui::Frame::new()
        .fill(color.gamma_multiply(design_tokens.status.badge_fill_alpha))
        .stroke(egui::Stroke::new(1.0, color))
        .corner_radius(design_tokens.status.badge_radius)
        .inner_margin(egui::Margin::symmetric(
            design_tokens.status.badge_padding_horizontal,
            design_tokens.status.badge_padding_vertical,
        ))
        .show(ui, |ui| {
            ui.colored_label(color, RichText::new(status.label.to_uppercase()).strong());
        });
}

fn tone_color(tone: StatusTone, design_tokens: &DesignTokens) -> Color32 {
    match tone {
        StatusTone::Neutral => design_tokens.colors.quality_unknown,
        StatusTone::Normal => design_tokens.colors.status_normal,
        StatusTone::Warning => design_tokens.colors.alarm_warning,
        StatusTone::Critical => design_tokens.colors.alarm_critical,
    }
}

fn render_trend(ui: &mut egui::Ui, samples: &VecDeque<f64>, id: &str, height: f32) {
    if samples.is_empty() {
        ui.label("Waiting for live samples…");
        return;
    }

    let points = PlotPoints::from_iter(
        samples
            .iter()
            .take(HISTORY_LIMIT)
            .enumerate()
            .map(|(index, value)| [index as f64, *value]),
    );
    Plot::new(id)
        .height(height)
        .allow_zoom(false)
        .allow_drag(false)
        .show(ui, |plot_ui| {
            plot_ui.line(Line::new("Active power", points));
        });
}
