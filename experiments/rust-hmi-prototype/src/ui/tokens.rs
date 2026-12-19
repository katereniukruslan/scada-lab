//! Prototype tokens for the current light HMI shell; values remain subject to screen and operator review.

use crate::egui::Color32;

pub(super) const TURBINE_ROTOR: Color32 = Color32::from_rgb(153, 162, 169);
pub(super) const TURBINE_TOWER: Color32 = Color32::from_rgb(194, 199, 203);

pub(super) const FONT_METRIC_VALUE: f32 = 20.0;
pub(super) const FONT_TURBINE_VALUE: f32 = 36.0;

pub(super) const TELEMETRY_DETAILS_MIN_HEIGHT: f32 = 145.0;
pub(super) const TELEMETRY_TREND_HEIGHT: f32 = 260.0;
pub(super) const SLD_PORTRAIT_BREAKPOINT: f32 = 900.0;
pub(super) const SLD_DESKTOP_HEIGHT: f32 = 430.0;
pub(super) const SLD_PORTRAIT_HEIGHT: f32 = 500.0;
pub(super) const SLD_DETAILS_MIN_HEIGHT: f32 = 260.0;
pub(super) const SLD_CONDUCTOR: Color32 = Color32::from_rgb(70, 78, 82);
pub(super) const SLD_BUSBAR: Color32 = Color32::from_rgb(49, 56, 60);
pub(super) const SLD_LABEL: Color32 = Color32::from_rgb(44, 51, 55);
pub(super) const SLD_CANVAS_BORDER: Color32 = Color32::from_rgb(211, 217, 220);
pub(super) const SLD_NODE_SURFACE: Color32 = Color32::from_rgb(255, 255, 255);
pub(super) const SLD_HOVER: Color32 = Color32::from_rgb(102, 144, 170);
pub(super) const SLD_SELECTED: Color32 = Color32::from_rgb(31, 105, 145);
pub(super) const OVERVIEW_CARD_COLUMNS: usize = 4;
pub(super) const OVERVIEW_CARD_MIN_HEIGHT: f32 = 205.0;
pub(super) const TURBINE_SYMBOL_WIDTH: f32 = 80.0;
pub(super) const TURBINE_SYMBOL_HEIGHT: f32 = 92.0;
pub(super) const TURBINE_ROTOR_RADIUS: f32 = 29.0;
