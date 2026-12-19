# Design Foundations

**Проект:** Industrial Automation Lab · Rust + egui
**Статус:** Draft / Proposed · v0.1


## Назначение
Единый источник визуальных параметров. Не содержит бизнес-логики, экранов или правил конкретного оборудования.

## Базовая шкала
Все размеры — логические points egui.

| Token | pt |
|---|---:|
| XXS | 2 |
| XS | 4 |
| SM | 8 |
| MD | 12 |
| LG | 16 |
| XL | 24 |
| XXL | 32 |
| XXXL | 48 |

## Семантические отступы
| Token | Compact | Standard | Comfortable |
|---|---:|---:|---:|
| page.padding | 16 | 24 | 32 |
| page.section_gap | 16 | 24 | 32 |
| grid.gap | 8 | 16 | 24 |
| card.padding | 8 | 16 | 24 |
| card.gap | 4 | 12 | 16 |
| panel.padding | 8 | 16 | 24 |
| panel.gap | 8 | 16 | 24 |
| toolbar.gap | 4 | 4 | 8 |
| field.gap | 4 | 8 | 12 |
| control.min_height | 26 | 34 | 44 |

## Типографика
| Role | pt |
|---|---:|
| Display | 32 |
| Page title | 24 |
| Section title | 18 |
| Component title | 14 |
| Body | 13 |
| Caption | 11 |

Числовые измерения: стабильная ширина, единицы измерения, предсказуемое форматирование. Проверить читаемость и поддержку табличных цифр выбранным шрифтом.

## Цветовые роли (предварительная светлая тема)
| Token | HEX |
|---|---|
| surface.canvas | #D8DADC |
| surface.panel | #E5E7E9 |
| surface.card | #F0F1F2 |
| surface.control | #C5C9CD |
| text.primary | #252A2E |
| text.secondary | #515A62 |
| border.default | #A3A9AF |
| alarm.critical | #B52D28 |
| alarm.warning | #C18B20 |
| selection.active | #376E9E |
| quality.unknown | #777F86 |

Цвет не является единственным носителем состояния. Нормальные состояния нейтральны. Качество данных и приоритет тревоги — независимые признаки. Проверить контраст и читаемость; палитра не означает соответствие ISA-101.

## Geometry и sizing
Предварительно: border 1 pt, card radius 4 pt, panel radius 0–4 pt, icon sizes 16/20/24 pt. Минимальные размеры специализированных HMI-виджетов определяются их контрактами. Плотность и масштабирование независимы; Comfortable не гарантирует доступность на touch-устройствах.

## Реализация
Raw tokens → semantic tokens → active theme/density → egui Style + custom widgets. Использовать типизированные структуры, один активный набор токенов. Не дублировать значения в экранах. Применять тему при инициализации или изменении профиля. Проверять в Gallery.

## Критерии готовности
Изменение card.padding меняет все стандартные карточки; тема применяется к стандартным и кастомным виджетам; все профили проверены на одинаковых примерах. Значения предварительные, не нормативные.
