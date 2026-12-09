import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';

export type StateVariant = 'error' | 'empty';

/**
 * The one error / empty state block. `error`: an error message with an icon and an action, "Try again" by
 * default. `empty`: a centred text with an optional action (shown only when `actionLabel` is set).
 * `action` fires when the button is pressed.
 */
@Component({
  selector: 'app-error-message',
  imports: [ButtonModule, MessageModule],
  templateUrl: './error-message.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorMessage {
  readonly message = input.required<string>();
  readonly variant = input<StateVariant>('error');
  readonly actionLabel = input<string>();
  readonly action = output<void>();

  protected readonly label = computed(
    () => this.actionLabel() ?? (this.variant() === 'error' ? 'Try again' : undefined),
  );
}
