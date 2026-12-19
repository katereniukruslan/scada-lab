use egui::{Context, Theme, vec2};

use crate::DesignTokens;

/// Apply the selected token set to egui's standard widgets and surfaces.
pub fn apply_theme(context: &Context, tokens: &DesignTokens) {
    let mut style = (*context.style_of(Theme::Light)).clone();
    style.spacing.item_spacing = vec2(tokens.spacing.sm, tokens.spacing.sm);
    style.spacing.button_padding = vec2(tokens.spacing.md, tokens.spacing.xs);
    style.visuals.panel_fill = tokens.colors.panel;
    style.visuals.window_fill = tokens.colors.canvas;
    style.visuals.widgets.noninteractive.bg_fill = tokens.colors.panel;
    style.visuals.widgets.noninteractive.fg_stroke.color = tokens.colors.text_primary;
    context.set_style_of(Theme::Light, style);
}
