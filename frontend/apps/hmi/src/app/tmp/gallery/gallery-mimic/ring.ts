import {
    reach,
    type Answer,
    type LinkStatus,
    type MimicStatuses,
    type NodeStatus,
    type Scheme,
    type SchemeLink,
} from '@scadalab/mimic';

// A made-up ring of four switches, as the strings of the field are wired (ADR-0031, plant/README.md).

/** The ring in order from the substation; the middle link has the standby port. */
export const RING_LINKS = ['sub-sw01', 'sw01-sw02', 'sw02-sw03', 'sw03-sw04', 'sw04-sub'] as const;
const STANDBY = 'sw02-sw03';

export type RingLink = (typeof RING_LINKS)[number];

const TURBINE_LINKS: readonly SchemeLink[] = [1, 2, 3, 4].map((number) => ({
    id: `sw0${String(number)}-WTG0${String(number)}`,
    from: { node: `sw0${String(number)}`, port: number < 3 ? 'top' : 'bottom' },
    to: { node: `WTG0${String(number)}`, port: number < 3 ? 'bottom' : 'top' },
}));

export const RING_SCHEME: Scheme = {
    size: { width: 760, height: 470 },
    nodes: [
        { id: 'sub', kind: 'switch', x: 90, y: 235 },
        { id: 'sw01', kind: 'switch', x: 300, y: 165 },
        { id: 'sw02', kind: 'switch', x: 560, y: 165 },
        { id: 'sw03', kind: 'switch', x: 560, y: 305 },
        { id: 'sw04', kind: 'switch', x: 300, y: 305 },
        { id: 'WTG01', kind: 'turbine', x: 300, y: 60 },
        { id: 'WTG02', kind: 'turbine', x: 560, y: 60 },
        { id: 'WTG03', kind: 'turbine', x: 560, y: 410 },
        { id: 'WTG04', kind: 'turbine', x: 300, y: 410 },
    ],
    links: [
        {
            id: 'sub-sw01',
            from: { node: 'sub', port: 'top' },
            bends: [{ x: 90, y: 165 }],
            to: { node: 'sw01', port: 'left' },
        },
        { id: 'sw01-sw02', from: { node: 'sw01', port: 'right' }, to: { node: 'sw02', port: 'left' } },
        { id: 'sw02-sw03', from: { node: 'sw02', port: 'bottom' }, to: { node: 'sw03', port: 'top' } },
        { id: 'sw03-sw04', from: { node: 'sw03', port: 'left' }, to: { node: 'sw04', port: 'right' } },
        {
            id: 'sw04-sub',
            from: { node: 'sw04', port: 'left' },
            bends: [{ x: 90, y: 305 }],
            to: { node: 'sub', port: 'bottom' },
        },
        ...TURBINE_LINKS,
    ],
};

export const RING_TEXTS = {
    path: { yes: '', no: 'No path', unknown: 'Path unknown' } satisfies Record<Answer, string>,
    cut: 'cable cut',
    standby: 'standby',
    unknown: 'state unknown',
    connected: 'connected',
} as const;

/**
 * What the ring shows for the given cuts. A cut link makes the switches open the standby port, as RSTP does; how long
 * that takes is not shown. A link in an unknown state opens nothing: no one has seen it fail.
 */
export function ringStatuses(cut: ReadonlySet<RingLink>, unknown: ReadonlySet<RingLink>): MimicStatuses {
    const standbyOpen = [...cut].some((link) => link !== STANDBY);
    const isCut = (id: string) => RING_LINKS.some((link) => link === id && cut.has(link));
    const isUnknown = (id: string) => RING_LINKS.some((link) => link === id && unknown.has(link));

    const passes = (id: string): Answer => {
        if (isCut(id) || (id === STANDBY && !standbyOpen)) return 'no';

        return isUnknown(id) ? 'unknown' : 'yes';
    };
    const { nodes, links } = reach(RING_SCHEME, ['sub'], { link: passes });

    return {
        nodes: new Map(RING_SCHEME.nodes.map(({ id }) => [id, nodeStatus(id, nodes.get(id) ?? 'unknown')])),
        links: new Map(
            RING_SCHEME.links.map(({ id }): [string, LinkStatus] => {
                const reached = links.get(id) ?? 'unknown';
                const status = { reached, passes: passes(id) };

                if (isCut(id)) return [id, { ...status, condition: 'critical', label: `${id}, ${RING_TEXTS.cut}` }];
                if (isUnknown(id))
                    return [id, { ...status, condition: 'warning', label: `${id}, ${RING_TEXTS.unknown}` }];
                if (status.passes === 'no') {
                    const caption = RING_TEXTS.standby;

                    return [id, { ...status, condition: 'normal', caption, label: `${id}, ${caption}` }];
                }

                return [
                    id,
                    {
                        ...status,
                        condition: reached === 'yes' ? 'normal' : 'affected',
                        label: `${id}, ${reached === 'yes' ? RING_TEXTS.connected : RING_TEXTS.path[reached]}`,
                    },
                ];
            }),
        ),
    };
}

function nodeStatus(id: string, path: Answer): NodeStatus {
    const text = RING_TEXTS.path[path];

    return {
        condition: path === 'yes' ? 'normal' : 'affected',
        lines: text === '' ? [] : [text],
        level: null,
        label: text === '' ? id : `${id}, ${text}`,
    };
}
