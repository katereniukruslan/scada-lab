# Component Inventory

**Проект:** Industrial Automation Lab · Rust + egui
**Статус:** Draft / Proposed · v0.1


## Назначение
Каталог кандидатов, а не обязательство реализовать всё. P0 — фундамент, P1 — первый функциональный HMI, P2 — последующие сценарии. Native — стандартный egui, Adapter — тонкая композиция/настройка, Custom — собственная реализация.

| Category | Components | Priority | Strategy |
|---|---|---|---|
| Primitives | Stack, Row, Inset, Grid | P0 | Adapter |
| Primitives | Split, Center, ScrollArea, Divider, Spacer | P0/P1 | Native / Adapter |
| Containers | Surface, Card, Panel, Section | P0 | Adapter |
| Structure | Page, PageHeader, Toolbar | P0 | Adapter |
| Controls | Button, Input, Checkbox, Select | P0 | Native / Adapter |
| Controls | Switch, Slider | P1 | Native / Adapter |
| Navigation | Sidebar, Tabs, Menu | P0/P1 | Adapter |
| Navigation | Breadcrumb | P2 | Adapter |
| Data Display | Table, KeyValue, Status, List | P1 | Native / Adapter |
| Feedback | Loading, EmptyState, ErrorState, Progress | P1 | Adapter |
| Overlay | Dialog, Tooltip, Popover | P1 | Native / Adapter |
| Forms | Field, Form | P1 | Adapter |
| HMI Measurements | MeasurementValue, AnalogIndicator, DigitalIndicator | P1 | Custom |
| HMI Status | DataQuality, EquipmentStatus, ConnectionStatus | P1 | Custom / Adapter |
| HMI Symbols | Turbine, Breaker, Transformer, Busbar | P1 | Custom |
| HMI Trends | Sparkline, TrendChart | P1 | Adapter / Custom |
| HMI Alarms | AlarmIndicator, AlarmTable, AlarmSummary | P1/P2 | Composite |
| Composite | TurbineCard, TransformerCard, EquipmentFaceplate | P1 | Composite |
| Layouts | Application, Overview | P0 | Adapter |
| Layouts | Diagram, MasterDetail, DataExplorer, Trend | P1 | Adapter |
| Layouts | Engineering | P2 | Adapter |

## Границы
Контейнеры не создаются для каждого виджета. MeasurementValue и Symbol могут использоваться самостоятельно. Composite объединяет контейнеры, primitives и виджеты. Стандартные egui widgets не оборачиваются без необходимости. Table и графики требуют отдельного выбора реализации и измерений.

## Проверка потребностей
Plant Overview: Page, Card, Grid, MeasurementValue, TurbineSymbol, DataQuality.
Substation: DiagramLayout, Toolbar, Canvas, Breaker/Transformer/Busbar, Faceplate.
Telemetry Explorer: DataExplorerLayout, Filters, Table, DataQuality, Detail Panel.

## Жизненный цикл
Candidate → Specified → Implemented → Verified. Все позиции сейчас Candidate. При добавлении компонента указать сценарий, приоритет, контракт, стратегию и примеры Gallery. Приоритеты предварительные.
