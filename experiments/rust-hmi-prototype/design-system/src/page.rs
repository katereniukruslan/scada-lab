use egui::{Frame, InnerResponse, Margin, Ui};

use crate::DesignTokens;

pub struct Page<'a> {
    tokens: &'a DesignTokens,
}

impl<'a> Page<'a> {
    pub fn new(tokens: &'a DesignTokens) -> Self {
        Self { tokens }
    }

    /// Apply page inset and vertical section spacing around screen content.
    pub fn show<R>(self, ui: &mut Ui, content: impl FnOnce(&mut Ui) -> R) -> InnerResponse<R> {
        Frame::new()
            .inner_margin(Margin::same(self.tokens.page.padding))
            .show(ui, |ui| {
                ui.set_width(ui.available_width());
                ui.vertical(|ui| {
                    ui.spacing_mut().item_spacing.y = self.tokens.page.section_gap;
                    content(ui)
                })
                .inner
            })
    }
}
