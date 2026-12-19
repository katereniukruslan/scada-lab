# Composition Rules

**Проект:** Industrial Automation Lab · Rust + egui
**Статус:** Draft / Proposed · v0.1


## Назначение
Обязательные правила после принятия спецификации. Применяются к ручному и AI-generated коду. Исключения документируются и проходят review.

| ID | Rule | Requirement |
|---|---|---|
| CR-001 | No Magic Numbers | Не задавать произвольные визуальные размеры в экранах. Предметная геометрия схем и вычисляемые размеры допустимы. |
| CR-002 | Parent Owns External Spacing | Родитель задаёт положение, gap и доступное пространство. |
| CR-003 | Component Owns Internal Geometry | Компонент определяет внутренние padding, layout и визуальные состояния. |
| CR-004 | No Duplicate Padding | Не добавлять повторный inset вокруг содержимого стандартного контейнера без причины. |
| CR-005 | Semantic Tokens Only | Общие компоненты используют токены по назначению. Raw scale допустима при определении семантических токенов. |
| CR-006 | Stable Geometry | Изменение данных не должно непреднамеренно менять размеры и расположение. Resize и явное раскрытие допустимы. |
| CR-007 | Explicit Scroll Ownership | У каждой прокручиваемой области есть владелец; избегать вложенной прокрутки по одной оси без необходимости. |
| CR-008 | Centralized Density | Профиль выбирается приложением, не отдельным виджетом. |
| CR-009 | No Business Logic in Design System | Не обращаться к SignalR, backend, stores; принимать presentation props и возвращать действия. |
| CR-010 | Prefer Composition | Использовать общие Card, Panel, Stack и другие контракты вместо дублирования. |
| CR-011 | Reuse Native egui Widgets | Не оборачивать весь egui API; адаптер нужен только для общего правила. |
| CR-012 | Document Component Contracts | Новые общие компоненты имеют anatomy, tokens, states, sizing и Gallery example. |

## Пример
```
Page (page.padding)
└── Grid (grid.gap)
    └── Card (card.padding, card.gap)
        └── Widget (own geometry)
```

```rust
// Предлагаемый API, не готовый API egui.
OverviewLayout::new().show(ui, |ui| {
    PageHeader::new("Plant Overview").show(ui);
    EquipmentGrid::new().show(ui, |ui| {
        for turbine in turbines {
            TurbineCard::new(turbine).show(ui);
        }
    });
});
```

## Dependency boundaries
Foundations/tokens → theme/primitives → generic components/layouts. HMI widgets используют общий UI API. Composite и Screens используют HMI и UI; generic UI не зависит от HMI. App composition root выбирает тему/реализацию. Направление стрелок здесь — порядок построения, зависимости кода направлены к используемому нижнему уровню.

## Review и verification
Проверить отсутствие дублирования токенов, ownership отступов/scroll, стабильность геометрии, состояния данных, keyboard/focus для интерактивных компонентов, работу на разных размерах viewport и плотности. Автоматизировать тесты токенов и геометрии там, где это возможно; визуальные проверки в Gallery. Не обещать pixel-perfect без тестов.

## Порядок принятия
Foundations → Inventory → Anatomy → Layouts → Composition Rules. Проверить на трёх контрольных экранах, затем реализовать P0. Не создавать универсальный layout engine или второй дизайн-системный backend заранее.
