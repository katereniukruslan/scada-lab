use egui::{Color32, Frame, InnerResponse, Margin, Stroke, Ui};

use crate::DesignTokens;

#[derive(Debug, Clone, Copy)]
pub struct SurfaceStyle {
    pub background: Color32,
    pub border: Stroke,
    pub padding: i8,
    pub radius: u8,
}

/// Render a surface that owns its fill, border and inner padding.
pub fn surface<R>(
    ui: &mut Ui,
    style: &SurfaceStyle,
    content: impl FnOnce(&mut Ui) -> R,
) -> InnerResponse<R> {
    Frame::new()
        .fill(style.background)
        .stroke(style.border)
        .inner_margin(Margin::same(style.padding))
        .corner_radius(style.radius)
        .show(ui, content)
}

pub struct Card<'a> {
    tokens: &'a DesignTokens,
}

impl<'a> Card<'a> {
    pub fn new(tokens: &'a DesignTokens) -> Self {
        Self { tokens }
    }

    /// Render a card body; the card owns its surface, inner padding and vertical gap.
    pub fn show<R>(self, ui: &mut Ui, content: impl FnOnce(&mut Ui) -> R) -> InnerResponse<R> {
        let tokens = self.tokens;
        let style = SurfaceStyle {
            background: tokens.colors.card,
            border: Stroke::new(tokens.card.border_width, tokens.colors.border),
            padding: tokens.card.padding,
            radius: tokens.card.radius,
        };

        surface(ui, &style, |ui| {
            ui.set_width(ui.available_width());
            ui.scope(|ui| {
                ui.spacing_mut().item_spacing.y = tokens.card.gap;
                content(ui)
            })
            .inner
        })
    }
}
