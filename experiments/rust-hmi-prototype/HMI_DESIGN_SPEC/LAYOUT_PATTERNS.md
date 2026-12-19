# Layout Patterns

**Проект:** Industrial Automation Lab · Rust + egui
**Статус:** Draft / Proposed · v0.1


## Назначение
Переиспользуемые схемы регионов. Layout владеет размещением, размерами, прокруткой и адаптацией; Screen — содержимым, данными и действиями.

## Application Shell
```
+------------------------------------------+
| Header                                   |
| Alarm Bar (reserved region)              |
+----------+--------------------+----------+
| Nav      | Workspace          | Context? |
|          |                    |          |
+----------+--------------------+----------+
| Status Bar                               |
+------------------------------------------+
```
Header/Status — фиксированные токенами высоты; Nav — сворачиваемая; Workspace — оставшееся пространство; Context — опциональный. Не дублировать Context в Shell и Diagram: выбирается один владелец. Alarm Bar не меняет высоту от числа тревог.

## Overview
```
Page Header
KPI Row
Equipment Grid
Trends / Summary
```
Page владеет padding, Grid — gap и колонками. Однотипные карточки выровнены. Workspace может прокручиваться вертикально. Изменение телеметрии не меняет число колонок.

## Diagram
```
Toolbar
+----------------------+-----------+
| Diagram Canvas       | Faceplate |
+----------------------+-----------+
```
Canvas владеет pan/zoom и clipping, Faceplate — собственной прокруткой. При выборе оборудования сохранять viewport. На узком экране детали могут открываться отдельно.

## Master Detail
```
Page Header
+----------------+-----------------+
| Equipment List | Equipment Detail|
+----------------+-----------------+
```
Список и детали имеют независимую прокрутку при необходимости. Split задаёт размеры и ограничения; выбор не меняет геометрию.

## Data Explorer
```
Page Header
Toolbar / Filters
Table (virtualized if necessary)
Status / Pagination
```
Таблица владеет прокруткой строк, заголовок и фильтры остаются доступными. Длинные значения не расширяют колонки произвольно.

## Trend Workspace
```
Toolbar / Time Range
Signal Selector | Chart
Time Controls / Legend
```
График занимает доступное пространство; zoom не меняет внешний layout. Пустое состояние сохраняет рабочую область.

## Engineering
Navigation / Protocol Inspector / Diagnostics; кандидат на композицию MasterDetail и DataExplorer, отдельный layout только при отличающемся контракте.

## Responsive и sizing
Предварительные классы viewport: Compact <600, Medium 600–1023, Expanded >=1024 logical points. Проверить на реальном браузере. Узкие экраны: меньше колонок, сворачиваемая навигация, отдельное отображение деталей. Не уменьшать читаемость ради сохранения desktop layout. Точные min/max размеров регионов определить в Gallery; не выдавать кандидаты за готовые требования.

## Проверка
Три контрольных экрана: Plant Overview, Substation, Telemetry Explorer. Проверить resize, плотность, длинные значения, отсутствие данных, потерю соединения, прокрутку и выбор оборудования.
