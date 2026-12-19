# Component Anatomy

**Проект:** Industrial Automation Lab · Rust + egui
**Статус:** Draft / Proposed · v0.1


## Назначение
Стандартизировать внутреннюю структуру и ответственность компонентов. Контракт описывает slots, tokens, variants, sizing, states, accessibility и constraints. Не каждый компонент обязан иметь Header/Body/Footer.

| Component | Anatomy | Responsibility | Tokens |
|---|---|---|---|
| Surface | Content | Фон, граница, inset | surface.*, border.* |
| Card | Header?, Body, Footer? | Padding, gap, frame | card.* |
| Panel | Header?, Content, Status? | Рабочая область | panel.* |
| Section | Header?, Content | Логическая группа | section.* |
| Page | Header?, Sections | Внешний inset, группы | page.* |
| Toolbar | Leading, Actions, Trailing? | Группы действий | toolbar.* |
| Field | Label, Control, Hint/Error? | Подпись и валидация | field.* |
| Dialog | Title, Body, Actions | Модальное взаимодействие | dialog.* |
| MeasurementValue | Value, Unit, Quality cue? | Форматирование измерения | typography.*, measurement.* |
| Symbol | Geometry, State cue | Графическое состояние | symbol.* |

? — опциональная область. Неопределённые семейства токенов добавляются при спецификации соответствующего компонента.

## Card contract
```
Card (padding = card.padding)
  Header?  ── title / actions
  gap      ── card.gap
  Body     ── content slot
  gap      ── card.gap
  Footer?  ── status / actions
```
Внешнее расположение задаёт родитель. Card владеет внутренним padding и расстояниями между присутствующими slots. Не добавлять gap для отсутствующего slot; для однотипных карточек сетка/композиция может явно резервировать место. Варианты default/outlined/flat — кандидаты, не обязательны для P0. Профиль плотности наследуется. Высота определяется содержимым или контрактом сетки, не значением телеметрии.

## TurbineCard — пример композиции
```
TurbineCard
└── Card
    ├── Header: EquipmentTitle
    ├── Body: Row
    │   ├── TurbineSymbol
    │   └── Stack
    │       ├── MeasurementLabel
    │       └── MeasurementValue
    └── Footer: DataQuality
```
MeasurementValue не знает о Card. Значение отсутствует — показываем прочерк и качество, не ноль. Состояния Good/Uncertain/Bad не заменяют состояние тревоги. Не менять размеры при переходе между состояниями. Длинные значения форматируются согласно контракту; критически важные данные не скрываются без альтернативы.

## Шаблон спецификации
```yaml
component: Card
category: container
slots: {header: optional, body: required, footer: optional}
tokens: [card.padding, card.gap, card.radius, surface.card]
variants: [default]
density: inherited
external_spacing: parent
internal_spacing: self
```
Это документация, не runtime DSL. Интерактивные компоненты дополнительно описывают keyboard/focus, disabled/pending/error и возвращаемые действия. Gallery проверяет каждый slot, состояния, плотность и длинное содержимое.
