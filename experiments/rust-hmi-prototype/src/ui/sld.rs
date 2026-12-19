use crate::egui;
use egui::{Align2, Color32, RichText, Sense, Stroke, StrokeKind};

use super::tokens;
use hmi_design_system::{Card, DesignTokens, Page, Space, row, stack};

#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum SldEquipment {
    Grid,
    Q1,
    Transformer,
    Q2,
    Busbar,
    Q3,
    WindFarm,
    Q4,
    FutureBay,
}

impl SldEquipment {
    fn title(self) -> &'static str {
        match self {
            Self::Grid => "External grid · 110 kV",
            Self::Q1 => "Q1 · 110 kV circuit breaker",
            Self::Transformer => "T1 · 110/35 kV transformer",
            Self::Q2 => "Q2 · 35 kV incomer breaker",
            Self::Busbar => "35 kV busbar",
            Self::Q3 => "Q3 · wind farm feeder",
            Self::WindFarm => "Wind farm · WTG-01…WTG-08",
            Self::Q4 => "Q4 · reserved bay",
            Self::FutureBay => "Future PV / storage bay",
        }
    }

    fn symbol_reference(self) -> &'static str {
        match self {
            Self::Q1 | Self::Q2 | Self::Q3 | Self::Q4 => "IEC 60617 S00287 · circuit breaker",
            Self::Transformer => "IEC 60617 S00841 · two-winding transformer, form 1",
            Self::Busbar => "IEC 60617 S00001 · general connection; busbar named by topology",
            Self::Grid | Self::WindFarm | Self::FutureBay => "Named topology node",
        }
    }

    fn live_state(self) -> &'static str {
        match self {
            Self::Grid => "Connection state is not available in this prototype.",
            Self::WindFarm => "Only WTG-01 telemetry is available; feeder state is not connected.",
            Self::FutureBay => "Reserved in the concept; no equipment is modelled.",
            Self::Busbar => "Live voltage and bus state are not connected.",
            _ => "Switch position is not connected to live substation telemetry.",
        }
    }
}

#[derive(Clone, Copy)]
pub(crate) enum SldAction {
    Select(SldEquipment),
    Clear,
}

pub(super) fn screen(
    ui: &mut egui::Ui,
    selected: Option<SldEquipment>,
    design_tokens: &DesignTokens,
) -> Option<SldAction> {
    let portrait = ui.available_width() < tokens::SLD_PORTRAIT_BREAKPOINT;
    let mut action = keyboard_action(ui, selected);
    let selected_for_view = match action {
        Some(SldAction::Select(equipment)) => Some(equipment),
        Some(SldAction::Clear) => None,
        None => selected,
    };
    egui::ScrollArea::vertical().show(ui, |ui| {
        Page::new(design_tokens).show(ui, |ui| {
            stack(ui, design_tokens, Space::Xs, |ui| {
                ui.heading("Substation · Single-line diagram");
                ui.label("Illustrative topology · inspection only · no switching commands");
                ui.label(
                    "Select with pointer/touch or use arrow keys to move between elements; Escape clears selection.",
                );
            });

            let available_width = ui.available_width();
            let diagram_width = if portrait {
                available_width
            } else {
                (available_width * 0.70).max(480.0)
            };

            if portrait {
                stack(ui, design_tokens, Space::Md, |ui| {
                    if let Some(equipment) = diagram(ui, selected_for_view, true, design_tokens) {
                        action = Some(SldAction::Select(equipment));
                    }
                    if let Some(equipment) =
                        equipment_status_list(ui, selected_for_view, design_tokens)
                    {
                        action = Some(SldAction::Select(equipment));
                    }
                    if let Some(clear) = equipment_details(ui, selected_for_view, design_tokens) {
                        action = Some(clear);
                    }
                });
            } else {
                let side_width =
                    available_width - diagram_width - design_tokens.spacing.resolve(Space::Md);
                row(ui, design_tokens, Space::Md, |ui| {
                    let diagram_response = ui.allocate_ui_with_layout(
                        egui::vec2(diagram_width, tokens::SLD_DESKTOP_HEIGHT),
                        egui::Layout::top_down(egui::Align::Min),
                        |ui| diagram(ui, selected_for_view, false, design_tokens),
                    );
                    if let Some(equipment) = diagram_response.inner {
                        action = Some(SldAction::Select(equipment));
                    }
                    ui.allocate_ui_with_layout(
                        egui::vec2(side_width, tokens::SLD_DESKTOP_HEIGHT),
                        egui::Layout::top_down(egui::Align::Min),
                        |ui| {
                            if let Some(equipment) =
                                equipment_status_list(ui, selected_for_view, design_tokens)
                            {
                                action = Some(SldAction::Select(equipment));
                            }
                        },
                    );
                });

                ui.allocate_ui_with_layout(
                    egui::vec2(diagram_width, tokens::SLD_DETAILS_MIN_HEIGHT),
                    egui::Layout::top_down(egui::Align::Min),
                    |ui| {
                        if let Some(clear) = equipment_details(ui, selected_for_view, design_tokens)
                        {
                            action = Some(clear);
                        }
                    },
                );
            }

            ui.label(
                RichText::new("Topology follows the project concept; bay roles and switch positions remain unvalidated.")
                    .small()
                    .color(design_tokens.colors.text_muted),
            );
            action
        })
        .inner
    })
    .inner
}

fn equipment_status_list(
    ui: &mut egui::Ui,
    selected: Option<SldEquipment>,
    design_tokens: &DesignTokens,
) -> Option<SldEquipment> {
    const EQUIPMENT: [SldEquipment; 9] = [
        SldEquipment::Grid,
        SldEquipment::Q1,
        SldEquipment::Transformer,
        SldEquipment::Q2,
        SldEquipment::Busbar,
        SldEquipment::Q3,
        SldEquipment::WindFarm,
        SldEquipment::Q4,
        SldEquipment::FutureBay,
    ];

    Card::new(design_tokens)
        .show(ui, |ui| {
            ui.set_min_width(180.0);
            ui.heading("Equipment status");
            ui.label(
                RichText::new("Substation telemetry unavailable")
                    .small()
                    .color(design_tokens.colors.alarm_warning),
            );
            ui.add_space(design_tokens.spacing.sm);

            let mut clicked = None;
            egui::ScrollArea::vertical()
                .id_salt("sld-equipment-status")
                .show(ui, |ui| {
                    for equipment in EQUIPMENT {
                        let title = equipment.title();
                        let short_title = title.split(" · ").next().unwrap_or(title);
                        let response = ui.selectable_label(
                            selected == Some(equipment),
                            format!("{short_title}    NOT AVAILABLE"),
                        );
                        response.clone().on_hover_text(title);
                        if response.clicked() {
                            clicked = Some(equipment);
                        }
                    }
                });
            clicked
        })
        .inner
}

fn keyboard_action(ui: &egui::Ui, selected: Option<SldEquipment>) -> Option<SldAction> {
    const EQUIPMENT: [SldEquipment; 9] = [
        SldEquipment::Grid,
        SldEquipment::Q1,
        SldEquipment::Transformer,
        SldEquipment::Q2,
        SldEquipment::Busbar,
        SldEquipment::Q3,
        SldEquipment::WindFarm,
        SldEquipment::Q4,
        SldEquipment::FutureBay,
    ];

    ui.ctx().input(|input| {
        if input.key_pressed(egui::Key::Escape) && selected.is_some() {
            return Some(SldAction::Clear);
        }

        let next =
            input.key_pressed(egui::Key::ArrowRight) || input.key_pressed(egui::Key::ArrowDown);
        let previous =
            input.key_pressed(egui::Key::ArrowLeft) || input.key_pressed(egui::Key::ArrowUp);
        if !next && !previous {
            return None;
        }

        let current =
            selected.and_then(|selected| EQUIPMENT.iter().position(|item| *item == selected));
        let index = match (current, next) {
            (Some(index), true) => (index + 1) % EQUIPMENT.len(),
            (Some(index), false) => (index + EQUIPMENT.len() - 1) % EQUIPMENT.len(),
            (None, true) => 0,
            (None, false) => EQUIPMENT.len() - 1,
        };
        Some(SldAction::Select(EQUIPMENT[index]))
    })
}

fn equipment_details(
    ui: &mut egui::Ui,
    selected: Option<SldEquipment>,
    design_tokens: &DesignTokens,
) -> Option<SldAction> {
    Card::new(design_tokens)
        .show(ui, |ui| {
            ui.set_min_width(210.0);
            ui.set_min_height(tokens::SLD_DETAILS_MIN_HEIGHT);
            if let Some(equipment) = selected {
                ui.heading("Equipment details");
                ui.add_space(design_tokens.spacing.sm);
                ui.label(RichText::new(equipment.title()).strong());
                detail_field(
                    ui,
                    "IEC symbol",
                    equipment.symbol_reference(),
                    design_tokens,
                );
                detail_field(ui, "Live state", equipment.live_state(), design_tokens);
                detail_field(
                    ui,
                    "Data quality",
                    "Unavailable · no substation tags",
                    design_tokens,
                );
                detail_field(ui, "Commands", "Disabled in this prototype", design_tokens);
                ui.add_space(design_tokens.spacing.sm);
                if ui.button("Clear selection").clicked() {
                    return Some(SldAction::Clear);
                }
            } else {
                ui.heading("Substation summary");
                ui.add_space(design_tokens.spacing.sm);
                detail_field(ui, "Nominal voltage", "110 kV / 35 kV", design_tokens);
                detail_field(ui, "Main transformer", "T1 · 110/35 kV", design_tokens);
                detail_field(
                    ui,
                    "Diagram bays",
                    "Q1–Q4 · preliminary roles",
                    design_tokens,
                );
                detail_field(
                    ui,
                    "Topology",
                    "Illustrative · not validated",
                    design_tokens,
                );
                ui.colored_label(
                    design_tokens.colors.alarm_warning,
                    "No live substation telemetry",
                );
                ui.add_space(design_tokens.spacing.sm);
                ui.label("Select a diagram element for details.");
            }
            None
        })
        .inner
}

fn detail_field(ui: &mut egui::Ui, label: &str, value: &str, design_tokens: &DesignTokens) {
    ui.label(
        RichText::new(label)
            .small()
            .color(design_tokens.colors.text_muted),
    );
    ui.label(value);
    ui.add_space(design_tokens.spacing.sm);
}

fn diagram(
    ui: &mut egui::Ui,
    selected: Option<SldEquipment>,
    portrait: bool,
    design_tokens: &DesignTokens,
) -> Option<SldEquipment> {
    let height = if portrait {
        tokens::SLD_PORTRAIT_HEIGHT
    } else {
        tokens::SLD_DESKTOP_HEIGHT
    };

    Card::new(design_tokens)
        .show(ui, |ui| {
            ui.heading("110/35 kV substation");
            ui.label("Click a symbol or bay to inspect · topology only");
            ui.add_space(design_tokens.spacing.sm);

            let size = egui::vec2(ui.available_width(), height - 90.0);
            let (response, painter) = ui.allocate_painter(size, Sense::click());
            let rect = response.rect;
            painter.rect_stroke(
                rect,
                4.0,
                Stroke::new(1.0, tokens::SLD_CANVAS_BORDER),
                StrokeKind::Inside,
            );

            let mut hit_regions = Vec::new();
            if portrait {
                draw_portrait(&painter, rect, selected, &mut hit_regions);
            } else {
                draw_landscape(&painter, rect, selected, &mut hit_regions);
            }

            if let Some(pointer) = response.hover_pos() {
                if let Some((hit_rect, equipment)) = hit_regions
                    .iter()
                    .find(|(hit_rect, _)| hit_rect.contains(pointer))
                {
                    highlight(&painter, *hit_rect, selected == Some(*equipment));
                    response.clone().on_hover_text(equipment.title());
                }
            }

            if response.clicked() {
                if let Some(pointer) = response.interact_pointer_pos() {
                    return hit_regions
                        .iter()
                        .find(|(hit_rect, _)| hit_rect.contains(pointer))
                        .map(|(_, equipment)| *equipment);
                }
            }
            None
        })
        .inner
}

fn draw_landscape(
    painter: &egui::Painter,
    rect: egui::Rect,
    selected: Option<SldEquipment>,
    hit_regions: &mut Vec<(egui::Rect, SldEquipment)>,
) {
    let color = tokens::SLD_CONDUCTOR;
    let point = |x: f32, y: f32| {
        egui::pos2(
            rect.left() + rect.width() * x,
            rect.top() + rect.height() * y,
        )
    };
    let y = 0.48;
    let grid = point(0.10, y);
    let q1 = point(0.28, y);
    let transformer = point(0.46, y);
    let q2 = point(0.63, y);
    let bus = point(0.75, y);

    draw_line(painter, point(0.05, y), q1 + egui::vec2(-26.0, 0.0), color);
    draw_breaker(painter, q1, true, selected == Some(SldEquipment::Q1));
    draw_line(
        painter,
        q1 + egui::vec2(26.0, 0.0),
        transformer + egui::vec2(-31.0, 0.0),
        color,
    );
    draw_transformer(
        painter,
        transformer,
        true,
        selected == Some(SldEquipment::Transformer),
    );
    draw_line(
        painter,
        transformer + egui::vec2(31.0, 0.0),
        q2 + egui::vec2(-26.0, 0.0),
        color,
    );
    draw_breaker(painter, q2, true, selected == Some(SldEquipment::Q2));
    draw_line(painter, q2 + egui::vec2(26.0, 0.0), bus, color);
    draw_line(
        painter,
        point(0.75, 0.24),
        point(0.75, 0.76),
        tokens::SLD_BUSBAR,
    );

    let q3 = point(0.82, 0.34);
    let wind_farm = point(0.94, 0.34);
    draw_line(
        painter,
        point(0.75, 0.34),
        q3 + egui::vec2(-26.0, 0.0),
        color,
    );
    draw_breaker(painter, q3, true, selected == Some(SldEquipment::Q3));
    draw_line(
        painter,
        q3 + egui::vec2(26.0, 0.0),
        wind_farm + egui::vec2(-50.0, 0.0),
        color,
    );
    bay_label(
        painter,
        wind_farm,
        "WIND FARM",
        selected == Some(SldEquipment::WindFarm),
    );

    let q4 = point(0.82, 0.66);
    let future_bay = point(0.94, 0.66);
    draw_line(
        painter,
        point(0.75, 0.66),
        q4 + egui::vec2(-26.0, 0.0),
        color,
    );
    draw_breaker(painter, q4, true, selected == Some(SldEquipment::Q4));
    draw_line(
        painter,
        q4 + egui::vec2(26.0, 0.0),
        future_bay + egui::vec2(-50.0, 0.0),
        color,
    );
    bay_label(
        painter,
        future_bay,
        "FUTURE BAY",
        selected == Some(SldEquipment::FutureBay),
    );

    text(painter, point(0.07, 0.38), "110 kV GRID", tokens::SLD_LABEL);
    text(painter, point(0.28, 0.58), "Q1", tokens::SLD_LABEL);
    text(
        painter,
        point(0.46, 0.58),
        "T1 · 110/35 kV",
        tokens::SLD_LABEL,
    );
    text(painter, point(0.63, 0.58), "Q2", tokens::SLD_LABEL);
    text(painter, point(0.75, 0.18), "35 kV BUS", tokens::SLD_LABEL);

    for (equipment, center, size) in [
        (SldEquipment::Grid, grid, egui::vec2(100.0, 48.0)),
        (SldEquipment::Q1, q1, egui::vec2(48.0, 58.0)),
        (
            SldEquipment::Transformer,
            transformer,
            egui::vec2(58.0, 62.0),
        ),
        (SldEquipment::Q2, q2, egui::vec2(48.0, 58.0)),
        (
            SldEquipment::Busbar,
            point(0.75, 0.50),
            egui::vec2(36.0, rect.height() * 0.55),
        ),
        (SldEquipment::Q3, point(0.82, 0.34), egui::vec2(48.0, 52.0)),
        (
            SldEquipment::WindFarm,
            point(0.94, 0.34),
            egui::vec2(100.0, 54.0),
        ),
        (SldEquipment::Q4, point(0.82, 0.66), egui::vec2(48.0, 52.0)),
        (
            SldEquipment::FutureBay,
            point(0.94, 0.66),
            egui::vec2(100.0, 54.0),
        ),
    ] {
        register_hit(
            painter,
            rect,
            center,
            size,
            equipment,
            selected,
            hit_regions,
        );
    }
}

fn draw_portrait(
    painter: &egui::Painter,
    rect: egui::Rect,
    selected: Option<SldEquipment>,
    hit_regions: &mut Vec<(egui::Rect, SldEquipment)>,
) {
    let color = tokens::SLD_CONDUCTOR;
    let point = |x: f32, y: f32| {
        egui::pos2(
            rect.left() + rect.width() * x,
            rect.top() + rect.height() * y,
        )
    };
    let x = 0.50;
    let grid = point(x, 0.09);
    let q1 = point(x, 0.23);
    let transformer = point(x, 0.39);
    let q2 = point(x, 0.55);
    let bus_y = 0.68;

    draw_line(painter, point(x, 0.04), q1 + egui::vec2(0.0, -26.0), color);
    draw_breaker(painter, q1, false, selected == Some(SldEquipment::Q1));
    draw_line(
        painter,
        q1 + egui::vec2(0.0, 26.0),
        transformer + egui::vec2(0.0, -31.0),
        color,
    );
    draw_transformer(
        painter,
        transformer,
        false,
        selected == Some(SldEquipment::Transformer),
    );
    draw_line(
        painter,
        transformer + egui::vec2(0.0, 31.0),
        q2 + egui::vec2(0.0, -26.0),
        color,
    );
    draw_breaker(painter, q2, false, selected == Some(SldEquipment::Q2));
    draw_line(painter, q2 + egui::vec2(0.0, 26.0), point(x, bus_y), color);
    draw_line(
        painter,
        point(0.15, bus_y),
        point(0.85, bus_y),
        tokens::SLD_BUSBAR,
    );

    let q3 = point(0.32, 0.78);
    let q4 = point(0.68, 0.78);
    draw_line(
        painter,
        point(0.32, bus_y),
        q3 + egui::vec2(0.0, -26.0),
        color,
    );
    draw_breaker(painter, q3, false, selected == Some(SldEquipment::Q3));
    draw_line(
        painter,
        q3 + egui::vec2(0.0, 26.0),
        point(0.32, 0.88),
        color,
    );
    draw_line(
        painter,
        point(0.68, bus_y),
        q4 + egui::vec2(0.0, -26.0),
        color,
    );
    draw_breaker(painter, q4, false, selected == Some(SldEquipment::Q4));
    draw_line(
        painter,
        q4 + egui::vec2(0.0, 26.0),
        point(0.68, 0.88),
        color,
    );

    text(painter, point(x, 0.02), "110 kV GRID", tokens::SLD_LABEL);
    text(painter, point(x + 0.10, 0.23), "Q1", tokens::SLD_LABEL);
    text(
        painter,
        point(x + 0.13, 0.39),
        "T1 · 110/35 kV",
        tokens::SLD_LABEL,
    );
    text(painter, point(x + 0.10, 0.55), "Q2", tokens::SLD_LABEL);
    text(painter, point(0.50, 0.63), "35 kV BUS", tokens::SLD_LABEL);
    bay_label(
        painter,
        point(0.32, 0.93),
        "WIND FARM",
        selected == Some(SldEquipment::WindFarm),
    );
    bay_label(
        painter,
        point(0.68, 0.93),
        "FUTURE BAY",
        selected == Some(SldEquipment::FutureBay),
    );

    for (equipment, center, size) in [
        (SldEquipment::Grid, grid, egui::vec2(100.0, 44.0)),
        (SldEquipment::Q1, q1, egui::vec2(52.0, 48.0)),
        (
            SldEquipment::Transformer,
            transformer,
            egui::vec2(64.0, 58.0),
        ),
        (SldEquipment::Q2, q2, egui::vec2(52.0, 48.0)),
        (
            SldEquipment::Busbar,
            point(0.50, bus_y),
            egui::vec2(rect.width() * 0.72, 30.0),
        ),
        (SldEquipment::Q3, q3, egui::vec2(48.0, 48.0)),
        (
            SldEquipment::WindFarm,
            point(0.32, 0.93),
            egui::vec2(rect.width() * 0.40, 42.0),
        ),
        (SldEquipment::Q4, q4, egui::vec2(48.0, 48.0)),
        (
            SldEquipment::FutureBay,
            point(0.68, 0.93),
            egui::vec2(rect.width() * 0.40, 42.0),
        ),
    ] {
        register_hit(
            painter,
            rect,
            center,
            size,
            equipment,
            selected,
            hit_regions,
        );
    }
}

fn draw_breaker(painter: &egui::Painter, center: egui::Pos2, horizontal: bool, selected: bool) {
    // IEC 60617 database snapshot 2019-03-05, S00287: circuit-breaker contact with the breaker-function cross.
    // The drawing uses project-owned vector primitives; the IEC database artwork is not copied.
    let color = if selected {
        tokens::SLD_SELECTED
    } else {
        tokens::SLD_CONDUCTOR
    };
    let transform = |x: f32, y: f32| {
        if horizontal {
            center + egui::vec2(y, x)
        } else {
            center + egui::vec2(x, y)
        }
    };
    let line = |a: (f32, f32), b: (f32, f32)| {
        painter.line_segment(
            [transform(a.0, a.1), transform(b.0, b.1)],
            Stroke::new(2.5, color),
        );
    };
    line((0.0, -26.0), (0.0, -8.0));
    line((0.0, 26.0), (0.0, 9.0));
    line((0.0, 8.0), (12.0, -5.0));
    line((-4.0, -12.0), (4.0, -4.0));
    line((-4.0, -4.0), (4.0, -12.0));
}

fn draw_transformer(painter: &egui::Painter, center: egui::Pos2, horizontal: bool, selected: bool) {
    // IEC 60617 database snapshot 2019-03-05, S00841 form 1; application note A00128 prefers this form for single-line use.
    let color = if selected {
        tokens::SLD_SELECTED
    } else {
        tokens::SLD_CONDUCTOR
    };
    let transform = |x: f32, y: f32| {
        if horizontal {
            center + egui::vec2(x, y)
        } else {
            center + egui::vec2(y, x)
        }
    };
    painter.line_segment(
        [transform(-31.0, 0.0), transform(-23.0, 0.0)],
        Stroke::new(2.5, color),
    );
    painter.line_segment(
        [transform(23.0, 0.0), transform(31.0, 0.0)],
        Stroke::new(2.5, color),
    );
    painter.circle_stroke(transform(-8.0, 0.0), 15.0, Stroke::new(2.5, color));
    painter.circle_stroke(transform(8.0, 0.0), 15.0, Stroke::new(2.5, color));
}

fn bay_label(painter: &egui::Painter, center: egui::Pos2, label: &str, selected: bool) {
    let size = egui::vec2(100.0, 42.0);
    let rect = egui::Rect::from_center_size(center, size);
    let stroke = if selected {
        tokens::SLD_SELECTED
    } else {
        tokens::SLD_CANVAS_BORDER
    };
    painter.rect_filled(rect, 4.0, tokens::SLD_NODE_SURFACE);
    painter.rect_stroke(rect, 4.0, Stroke::new(1.0, stroke), StrokeKind::Inside);
    text(painter, center, label, tokens::SLD_LABEL);
}

fn register_hit(
    painter: &egui::Painter,
    canvas: egui::Rect,
    center: egui::Pos2,
    size: egui::Vec2,
    equipment: SldEquipment,
    selected: Option<SldEquipment>,
    hit_regions: &mut Vec<(egui::Rect, SldEquipment)>,
) {
    let rect = egui::Rect::from_center_size(center, size).intersect(canvas);
    if selected == Some(equipment) {
        highlight(painter, rect, true);
    }
    hit_regions.push((rect, equipment));
}

fn highlight(painter: &egui::Painter, rect: egui::Rect, selected: bool) {
    let color = if selected {
        tokens::SLD_SELECTED
    } else {
        tokens::SLD_HOVER
    };
    painter.rect_stroke(rect, 6.0, Stroke::new(1.5, color), StrokeKind::Inside);
}

fn draw_line(painter: &egui::Painter, start: egui::Pos2, end: egui::Pos2, color: Color32) {
    painter.line_segment([start, end], Stroke::new(2.5, color));
}

fn text(painter: &egui::Painter, position: egui::Pos2, value: &str, color: Color32) {
    painter.text(
        position,
        Align2::CENTER_CENTER,
        value,
        egui::FontId::proportional(14.0),
        color,
    );
}
