import { Directive, ElementRef, inject } from '@angular/core';
import {
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { BOOK_RULES } from '@domain/books/book-rules';
import { formatCount } from '@presentation/books/book-count';
import { ParsedCount, parseCount } from './count-text';

export const COUNT_FORMAT_MESSAGE = 'Enter whole copies, for example 2 or 1,250.';

/**
 * A text input for a count of copies. It reads exactly what was typed or pasted: a number box drops what it doesn't
 * expect and saved "2,5" and "2.5" as 25, so text that isn't a whole number is refused with an error instead
 * (`{ format: message }`). The form control gets the number, or `null` while the field is empty or refused.
 */
@Directive({
  selector: 'input[appCountInput]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: CountInput, multi: true },
    { provide: NG_VALIDATORS, useExisting: CountInput, multi: true },
  ],
  host: {
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'off',
    '(input)': 'onInput()',
    '(blur)': 'onBlur()',
  },
})
export class CountInput implements ControlValueAccessor, Validator {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private parsed: ParsedCount = { kind: 'empty' };
  private onChange: (value: number | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: number | null): void {
    this.input.value = value === null ? '' : formatCount(value);
    this.parsed = parseCount(this.input.value);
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
    return this.parsed.kind === 'invalid' ? { format: COUNT_FORMAT_MESSAGE } : null;
  }

  protected onInput(): void {
    this.parsed = parseCount(this.input.value);
    this.onChange(this.parsed.kind === 'number' ? this.parsed.value : null);
  }

  /** Shows a count the way it will be saved ("1250" becomes "1,250"). Anything refused stays exactly as typed. */
  protected onBlur(): void {
    if (
      this.parsed.kind === 'number' &&
      this.parsed.value >= 0 &&
      this.parsed.value <= BOOK_RULES.maxStock
    ) {
      this.input.value = formatCount(this.parsed.value);
    }
    this.onTouched();
  }
}
