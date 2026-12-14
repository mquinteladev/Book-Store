import { Directive, ElementRef, inject } from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { formatPrice, ParsedPrice, parsePrice } from './price-text';

export const PRICE_FORMAT_MESSAGE =
  'Enter the price with a point before the cents, for example 19.99 or 1,250.00.';

/**
 * A text input for a price in US dollars. It reads exactly what was typed or pasted: a number box would drop the comma
 * in "19,99" and save 1,999, so text that isn't a price in US notation is refused with an error instead
 * (`{ format: message }`). The form control gets the number, or `null` while the field is empty or refused.
 */
@Directive({
  selector: 'input[appPriceInput]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: PriceInput, multi: true },
    { provide: NG_VALIDATORS, useExisting: PriceInput, multi: true },
  ],
  host: {
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    '(input)': 'onInput()',
    '(blur)': 'onBlur()',
  },
})
export class PriceInput implements ControlValueAccessor, Validator {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private parsed: ParsedPrice = { kind: 'empty' };
  private onChange: (value: number | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: number | null): void {
    this.parsed = value === null ? { kind: 'empty' } : { kind: 'number', value };
    this.input.value = value === null ? '' : formatPrice(value);
  }

  registerOnChange(onChange: (value: number | null) => void): void {
    this.onChange = onChange;
  }

  registerOnTouched(onTouched: () => void): void {
    this.onTouched = onTouched;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  validate(): ValidationErrors | null {
    return this.parsed.kind === 'invalid' ? { format: PRICE_FORMAT_MESSAGE } : null;
  }

  protected onInput(): void {
    this.parsed = parsePrice(this.input.value);
    this.onChange(this.parsed.kind === 'number' ? this.parsed.value : null);
  }

  /** Shows a number the way it will be saved ("1500" becomes "1,500.00"); refused text stays for the user to fix. */
  protected onBlur(): void {
    if (this.parsed.kind === 'number') {
      this.input.value = formatPrice(this.parsed.value);
    }
    this.onTouched();
  }
}
