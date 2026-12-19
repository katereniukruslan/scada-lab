# HMI Design System — Implementation Guide

**Status:** Draft v0.1 · **Target:** Rust + egui 0.38.1

Companion to DESIGN_FOUNDATIONS, COMPONENT_INVENTORY, COMPONENT_ANATOMY, LAYOUT_PATTERNS and COMPOSITION_RULES. These examples are architectural sketches, not a compiled library. Referenced domain types and auxiliary widgets still require implementation.

## 1. Typed design tokens

```rust
pub struct SpacingTokens {
    pub xs: f32,
    pub sm: f32,
    pub md: f32,
    pub lg: f32,
    pub xl: f32,
    pub xxl: f32,
}

pub struct CardTokens {
    pub padding: i8,
    pub gap: f32,
    pub radius: u8,
    pub border_width: f32,
}

pub struct PageTokens {
    pub padding: i8,
    pub section_gap: f32,
}

pub struct DesignTokens {
    pub spacing: SpacingTokens,
    pub colors: ColorTokens,
    pub typography: TypographyTokens,
    pub card: CardTokens,
    pub page: PageTokens,
}
```

## 2. Density system

```rust
#[derive(Debug, Clone, Copy, Default)]
pub enum Density {
    Compact,
    #[default]
    Standard,
    Comfortable,
}

impl CardTokens {
    pub fn from_density(density: Density) -> Self {
        let (padding, gap) = match density {
            Density::Compact => (8, 4.0),
            Density::Standard => (16, 12.0),
            Density::Comfortable => (24, 16.0),
        };
        Self { padding, gap, radius: 4, border_width: 1.0 }
    }
}
```

Resolve density centrally when constructing DesignTokens, not inside individual widgets.

## 3. Theme adapter

```rust
pub fn apply_theme(ctx: &egui::Context, tokens: &DesignTokens) {
    let mut style = (*ctx.style()).clone();
    style.spacing.item_spacing = egui::vec2(
        tokens.spacing.sm, tokens.spacing.sm,
    );
    style.spacing.button_padding = egui::vec2(
        tokens.spacing.md, tokens.spacing.xs,
    );
    style.visuals.panel_fill = tokens.colors.panel;
    style.visuals.window_fill = tokens.colors.canvas;
    ctx.set_style(style);
}
```

## 4. Layout primitives

```rust
#[derive(Clone, Copy)]
pub enum Space { XS, SM, MD, LG, XL }

impl SpacingTokens {
    pub fn resolve(&self, space: Space) -> f32 {
        match space {
            Space::XS => self.xs,
            Space::SM => self.sm,
            Space::MD => self.md,
            Space::LG => self.lg,
            Space::XL => self.xl,
        }
    }
}

pub fn stack<R>(
    ui: &mut egui::Ui,
    tokens: &DesignTokens,
    gap: Space,
    content: impl FnOnce(&mut egui::Ui) -> R,
) -> egui::InnerResponse<R> {
    ui.vertical(|ui| {
        ui.spacing_mut().item_spacing.y = tokens.spacing.resolve(gap);
        content(ui)
    })
}

pub fn row<R>(
    ui: &mut egui::Ui,
    tokens: &DesignTokens,
    gap: Space,
    content: impl FnOnce(&mut egui::Ui) -> R,
) -> egui::InnerResponse<R> {
    ui.horizontal(|ui| {
        ui.spacing_mut().item_spacing.x = tokens.spacing.resolve(gap);
        content(ui)
    })
}
```

Usage:

```rust
stack(ui, tokens, Space::MD, |ui| {
    ui.label("Active power");
    ui.heading("2.84 MW");
    ui.label("Quality: Good");
});
```

## 5. Surface container

```rust
pub struct SurfaceStyle {
    pub background: egui::Color32,
    pub border: egui::Stroke,
    pub padding: i8,
    pub radius: u8,
}

pub fn surface<R>(
    ui: &mut egui::Ui,
    style: &SurfaceStyle,
    content: impl FnOnce(&mut egui::Ui) -> R,
) -> egui::InnerResponse<R> {
    egui::Frame::new()
        .fill(style.background)
        .stroke(style.border)
        .inner_margin(egui::Margin::same(style.padding))
        .corner_radius(style.radius)
        .show(ui, content)
}
```

Surface owns background, border and padding. Card, Panel and other containers may reuse it; do not force wrappers where native egui is more suitable.

## 6. Card anatomy

```rust
pub struct Card<'a> {
    tokens: &'a DesignTokens,
}

impl<'a> Card<'a> {
    pub fn new(tokens: &'a DesignTokens) -> Self {
        Self { tokens }
    }

    pub fn show(
        self,
        ui: &mut egui::Ui,
        header: impl FnOnce(&mut egui::Ui),
        body: impl FnOnce(&mut egui::Ui),
        footer: impl FnOnce(&mut egui::Ui),
    ) -> egui::Response {
        let tokens = self.tokens;
        let style = SurfaceStyle {
            background: tokens.colors.card,
            border: egui::Stroke::new(
                tokens.card.border_width, tokens.colors.border,
            ),
            padding: tokens.card.padding,
            radius: tokens.card.radius,
        };
        surface(ui, &style, |ui| {
            ui.vertical(|ui| {
                ui.spacing_mut().item_spacing.y = tokens.card.gap;
                ui.vertical(header);
                ui.vertical(body);
                ui.vertical(footer);
            });
        }).response
    }
}
```

Each slot is grouped separately so the card gap applies between regions. This initial example has three required closures; optional slots must be implemented without leaving empty gaps.

## 7. Composite HMI component

```rust
pub fn turbine_card(
    ui: &mut egui::Ui,
    tokens: &DesignTokens,
    vm: &TurbineViewModel,
) {
    Card::new(tokens).show(
        ui,
        |ui| { equipment_title(ui, &vm.name); },
        |ui| {
            row(ui, tokens, Space::MD, |ui| {
                turbine_symbol(ui, vm.status);
                stack(ui, tokens, Space::XS, |ui| {
                    ui.label("Active power");
                    measurement_value(ui, &vm.active_power);
                });
            });
        },
        |ui| { data_quality(ui, vm.quality); },
    );
}
```

The composite belongs in the HMI layer, not the generic design-system foundation. It does not redefine card padding, border or background.

## 8. Page layout

```rust
pub fn page<R>(
    ui: &mut egui::Ui,
    tokens: &DesignTokens,
    content: impl FnOnce(&mut egui::Ui) -> R,
) -> egui::InnerResponse<R> {
    egui::Frame::new()
        .inner_margin(egui::Margin::same(tokens.page.padding))
        .show(ui, |ui| {
            ui.vertical(|ui| {
                ui.spacing_mut().item_spacing.y = tokens.page.section_gap;
                content(ui)
            }).inner
        })
}
```

## 9. Screen composition

```rust
pub fn plant_overview(
    ui: &mut egui::Ui,
    tokens: &DesignTokens,
    vm: &PlantOverviewViewModel,
) {
    page(ui, tokens, |ui| {
        page_header(ui, "Plant Overview");
        section(ui, "Plant Summary", |ui| {
            plant_summary(ui, tokens, &vm.summary);
        });
        section(ui, "Wind Turbines", |ui| {
            equipment_grid(ui, tokens, |ui| {
                for turbine in &vm.turbines {
                    turbine_card(ui, tokens, turbine);
                }
            });
        });
        section(ui, "Active Alarms", |ui| {
            alarm_summary(ui, &vm.alarms);
        });
    });
}
```

## 10. Source Code Architecture (Архитектура исходного кода)

```text
design_system/
├── Cargo.toml
├── src/
│   ├── lib.rs
│   ├── foundations/
│   │   ├── spacing.rs
│   │   ├── colors.rs
│   │   ├── typography.rs
│   │   ├── sizing.rs
│   │   └── density.rs
│   ├── tokens/
│   │   ├── design_tokens.rs
│   │   ├── card_tokens.rs
│   │   ├── panel_tokens.rs
│   │   └── page_tokens.rs
│   ├── theme/
│   │   ├── high_performance.rs
│   │   └── egui_adapter.rs
│   ├── primitives/
│   │   ├── stack.rs
│   │   ├── row.rs
│   │   ├── grid.rs
│   │   ├── inset.rs
│   │   └── split.rs
│   ├── containers/
│   │   ├── surface.rs
│   │   ├── card.rs
│   │   ├── panel.rs
│   │   └── section.rs
│   ├── components/
│   └── layouts/
└── tests/
```

### Module responsibilities

| Module | Responsibility |
|---|---|
| `foundations/` | Base spacing, colors, typography, sizing and density contracts. |
| `tokens/` | Typed semantic and component-specific tokens. |
| `theme/` | Concrete token sets and integration with egui Style. |
| `primitives/` | Reusable layout operations and spacing ownership. |
| `containers/` | Surface, Card, Panel and Section anatomy. |
| `components/` | Generic reusable UI components. |
| `layouts/` | Reusable screen layout patterns. |
| `tests/` | Token, composition and geometry verification. |

### Dependency rules

- Foundations must not depend on components, layouts or application code.
- Tokens use foundations; themes provide concrete token values.
- Primitives and containers consume tokens; components and layouts compose them.
- HMI-specific widgets and screen view models belong outside the generic design-system crate.
- The application composition root selects the theme and density profile.
- Expose the supported public API through `lib.rs`; keep implementation details private where possible.
- Start with one design-system crate, not a separate crate for every module. Add Rust module declarations (`mod.rs` or equivalent parent module files) as modules are implemented.

## 11. Verification checklist

- Compile against the pinned egui version for native and WASM targets.
- Verify nested spacing, optional slots, equal card sizing and scroll ownership.
- Verify all density profiles in the design-system gallery.
- Check geometry stability for changing values, missing data and long labels.
- Keep generic foundations independent of SCADA, backend and SignalR.
- Select token sets at the composition root. Token replacement changes styling; replacing component implementations requires a separate component API contract.

The numeric values and APIs remain provisional until verified. No compilation or visual regression tests have been performed on these examples.
