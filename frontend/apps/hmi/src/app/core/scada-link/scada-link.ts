import { Injectable, type Signal, computed, inject } from '@angular/core';
import { RealtimeChannels } from '../realtime';
import { type ScadaLinkState, worstOf } from './scada-link-state';

/**
 * The browser's link to the SCADA server as the operator sees it, in the shell header on every screen (ADR-0023).
 * Only reads the realtime channels the screens opened; opens none. The session (login, expiry) is not its business:
 * that is auth, stage 3 (ADR-0010).
 */
@Injectable({ providedIn: 'root' })
export class ScadaLink {
  private readonly channels = inject(RealtimeChannels);

  /** The worst of the open channels, `null` while none is open. */
  public readonly state: Signal<ScadaLinkState | null> = computed(() =>
    worstOf(this.channels.opened().map((channel) => channel.state())),
  );
}
