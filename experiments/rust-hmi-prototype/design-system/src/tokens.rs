use egui::Color32;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum Density {
    Compact,
    #[default]
    Standard,
    Comfortable,
}

#[derive(Debug, Clone, Copy)]
pub struct SpacingTokens {
    pub xxs: f32,
    pub xs: f32,
    pub sm: f32,
    pub md: f32,
    pub lg: f32,
    pub xl: f32,
    pub xxl: f32,
    pub xxxl: f32,
}

#[derive(Debug, Clone, Copy)]
pub enum Space {
    Xs,
    Sm,
    Md,
    Lg,
    Xl,
}

impl SpacingTokens {
    pub fn resolve(self, space: Space) -> f32 {
        match space {
            Space::Xs => self.xs,
            Space::Sm => self.sm,
            Space::Md => self.md,
            Space::Lg => self.lg,
            Space::Xl => self.xl,
        }
    }
}

#[derive(Debug, Clone, Copy)]
pub struct ColorTokens {
    pub canvas: Color32,
    pub panel: Color32,
    pub card: Color32,
    pub control: Color32,
    pub text_primary: Color32,
    pub text_secondary: Color32,
    pub text_muted: Color32,
    pub border: Color32,
    pub status_normal: Color32,
    pub alarm_critical: Color32,
    pub alarm_warning: Color32,
    pub selection_active: Color32,
    pub quality_unknown: Color32,
}

#[derive(Debug, Clone, Copy)]
pub struct TypographyTokens {
    pub brand: f32,
    pub display: f32,
    pub page_title: f32,
    pub section_title: f32,
    pub component_title: f32,
    pub body: f32,
    pub caption: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct ShellTokens {
    pub header_height: f32,
    pub header_padding_horizontal: i8,
    pub header_padding_vertical: i8,
    pub navigation_width: f32,
    pub compact_breakpoint: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct StatusTokens {
    pub badge_radius: u8,
    pub badge_padding_horizontal: i8,
    pub badge_padding_vertical: i8,
    pub badge_fill_alpha: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct CardTokens {
    pub padding: i8,
    pub gap: f32,
    pub radius: u8,
    pub border_width: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct PageTokens {
    pub padding: i8,
    pub section_gap: f32,
}

#[derive(Debug, Clone, Copy)]
pub struct DesignTokens {
    pub density: Density,
    pub spacing: SpacingTokens,
    pub colors: ColorTokens,
    pub typography: TypographyTokens,
    pub card: CardTokens,
    pub page: PageTokens,
    pub shell: ShellTokens,
    pub status: StatusTokens,
}

impl DesignTokens {
    /// Resolve one application-wide token set for the selected density profile.
    pub fn for_density(density: Density) -> Self {
        let (page_padding, page_section_gap, card_padding, card_gap, grid_gap): (
            i8,
            f32,
            i8,
            f32,
            f32,
        ) = match density {
            Density::Compact => (16, 16.0, 8, 4.0, 8.0),
            Density::Standard => (24, 24.0, 16, 12.0, 16.0),
            Density::Comfortable => (32, 32.0, 24, 16.0, 24.0),
        };

        Self {
            density,
            spacing: SpacingTokens {
                xxs: 2.0,
                xs: 4.0,
                sm: 8.0,
                md: 12.0,
                lg: 16.0,
                xl: 24.0,
                xxl: 32.0,
                xxxl: 48.0,
            },
            colors: ColorTokens {
                canvas: Color32::from_rgb(216, 218, 220),
                panel: Color32::from_rgb(229, 231, 233),
                card: Color32::from_rgb(240, 241, 242),
                control: Color32::from_rgb(197, 201, 205),
                text_primary: Color32::from_rgb(37, 42, 46),
                text_secondary: Color32::from_rgb(81, 90, 98),
                text_muted: Color32::from_rgb(119, 127, 134),
                border: Color32::from_rgb(163, 169, 175),
                status_normal: Color32::from_rgb(52, 112, 70),
                alarm_critical: Color32::from_rgb(181, 45, 40),
                alarm_warning: Color32::from_rgb(193, 139, 32),
                selection_active: Color32::from_rgb(55, 110, 158),
                quality_unknown: Color32::from_rgb(119, 127, 134),
            },
            typography: TypographyTokens {
                brand: 17.0,
                display: 32.0,
                page_title: 24.0,
                section_title: 18.0,
                component_title: 14.0,
                body: 13.0,
                caption: 11.0,
            },
            card: CardTokens {
                padding: card_padding,
                gap: card_gap,
                radius: 4,
                border_width: 1.0,
            },
            page: PageTokens {
                padding: page_padding,
                section_gap: page_section_gap.max(grid_gap),
            },
            shell: ShellTokens {
                header_height: 58.0,
                header_padding_horizontal: 20,
                header_padding_vertical: 10,
                navigation_width: 196.0,
                compact_breakpoint: 1000.0,
            },
            status: StatusTokens {
                badge_radius: 4,
                badge_padding_horizontal: 12,
                badge_padding_vertical: 8,
                badge_fill_alpha: 0.18,
            },
        }
    }
}
