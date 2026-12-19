use egui::{InnerResponse, Ui};

use crate::{DesignTokens, Space};

/// Lay out children vertically with a semantic gap owned by this composition.
pub fn stack<R>(
    ui: &mut Ui,
    tokens: &DesignTokens,
    gap: Space,
    content: impl FnOnce(&mut Ui) -> R,
) -> InnerResponse<R> {
    ui.vertical(|ui| {
        ui.spacing_mut().item_spacing.y = tokens.spacing.resolve(gap);
        content(ui)
    })
}

/// Lay out children horizontally with a semantic gap owned by this composition.
pub fn row<R>(
    ui: &mut Ui,
    tokens: &DesignTokens,
    gap: Space,
    content: impl FnOnce(&mut Ui) -> R,
) -> InnerResponse<R> {
    ui.horizontal(|ui| {
        ui.spacing_mut().item_spacing.x = tokens.spacing.resolve(gap);
        content(ui)
    })
}
