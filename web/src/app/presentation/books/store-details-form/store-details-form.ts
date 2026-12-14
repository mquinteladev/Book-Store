import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { Book, StoreDetails } from '@domain/books/book';
import { BOOK_RULES } from '@domain/books/book-rules';
import { Genre, GENRES } from '@domain/books/genre';
import { AppError } from '@domain/common/app-error';
import { formatCount } from '@presentation/books/book-count';
import { CountInput } from '@presentation/books/store-details-form/count-input/count-input';
import { CoverImage } from '@presentation/common/cover-image/cover-image';
import { errorText } from '@presentation/common/error-text/error-text';
import {
  PRICE_DECIMALS_MESSAGE,
  PriceInput,
} from '@presentation/books/store-details-form/price-input/price-input';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { map, merge } from 'rxjs';

/** The Open Library fields shown above the form: a catalog result (add) or a store book (edit). */
type BookSummary = Pick<Book, 'title' | 'author' | 'isbn' | 'publishedYear' | 'coverUrl'>;

type Field = keyof StoreDetails;

/** In screen order: the first field with an error gets the focus. */
const FIELDS: readonly Field[] = ['genre', 'price', 'stock', 'description'];
const REQUIRED: readonly Field[] = ['genre', 'price'];

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** The error texts. Every limit comes from `BOOK_RULES`. */
const MESSAGES = {
  genre: 'Choose a genre.',
  priceRequired: 'Enter a price.',
  priceRange: `Enter a price from ${usd.format(10 ** -BOOK_RULES.priceDecimals)} to ${usd.format(BOOK_RULES.maxPrice)}.`,
  priceDecimals: PRICE_DECIMALS_MESSAGE,
  stock: `Enter a whole number from 0 to ${formatCount(BOOK_RULES.maxStock)}.`,
  description: `Keep the description to ${formatCount(BOOK_RULES.maxDescriptionLength)} characters or fewer.`,
} as const;

/**
 * A validator whose error value is the text to show, so a client error and a server error (`{ server: text }`) are
 * read the same way.
 */
function rule(key: string, isValid: (value: unknown) => boolean, message: string): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    isValid(control.value) ? null : { [key]: message };
}

const isNumber = (value: unknown): value is number => typeof value === 'number';
// PrimeNG's select reports an empty choice as `undefined`.
const isFilled = (value: unknown) => value !== null && value !== undefined && value !== '';

const priceRules = [
  rule('required', isFilled, MESSAGES.priceRequired),
  rule(
    'range',
    (value) => !isNumber(value) || (value > 0 && value <= BOOK_RULES.maxPrice),
    MESSAGES.priceRange,
  ),
  rule(
    'decimals',
    (value) => !isNumber(value) || Number(value.toFixed(BOOK_RULES.priceDecimals)) === value,
    MESSAGES.priceDecimals,
  ),
];
// Blank stock is allowed: it counts as 0 copies.
const stockRule = rule(
  'range',
  (value) =>
    value === null ||
    (isNumber(value) && Number.isInteger(value) && value >= 0 && value <= BOOK_RULES.maxStock),
  MESSAGES.stock,
);
const descriptionRule = rule(
  'maxLength',
  (value) => typeof value !== 'string' || value.length <= BOOK_RULES.maxDescriptionLength,
  MESSAGES.description,
);

/** The hints under Stock and Description, linked to their fields with `aria-describedby`. */
const HINT_IDS: Partial<Record<Field, string>> = {
  stock: 'book-stock-hint',
  description: 'book-description-hint',
};

/** The add and the edit dialog's frame: 40rem wide, nearly the full width on a phone. */
export const BOOK_DIALOG_CLASS = 'w-160 max-w-[95vw]';

/** What `submit` asks its caller to do with valid details: save them, and return an error for the form to show. */
export type SaveDetails = (details: StoreDetails) => Promise<AppError | null>;

/**
 * The store details of a book, shared by the add and the edit dialog: a summary of the book,
 * then Genre, Price, Stock and Description with the API's limits. Errors show under a field once it was touched or
 * after a Save attempt; the API's own field errors show in the same place until that field is edited.
 * The dialog owns the buttons and calls `submit`; Enter in Price or Stock asks for it through `submitted`.
 */
@Component({
  selector: 'app-store-details-form',
  imports: [
    ReactiveFormsModule,
    NgTemplateOutlet,
    SelectModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    PriceInput,
    CountInput,
    TextareaModule,
    MessageModule,
    CoverImage,
  ],
  templateUrl: './store-details-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoreDetailsForm implements OnInit {
  readonly book = input.required<BookSummary>();
  /** The details to start from (edit); a new book starts with no genre, no price and 0 copies. */
  readonly initial = input<StoreDetails | null>(null);
  /** Enter in Price or Stock: the dialog saves as if Save was pressed. */
  readonly submitted = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly generalMessage = viewChild<ElementRef<HTMLElement>>('generalMessage');

  protected readonly genres = [...GENRES];
  protected readonly errorId = errorId;
  protected readonly maxDescriptionLength = formatCount(BOOK_RULES.maxDescriptionLength);

  protected readonly form = new FormGroup({
    genre: new FormControl<Genre | null>(null, rule('required', isFilled, MESSAGES.genre)),
    price: new FormControl<number | null>(null, priceRules),
    stock: new FormControl<number | null>(0, stockRule),
    description: new FormControl('', { nonNullable: true, validators: descriptionRule }),
  });

  private readonly _saving = signal(false);
  /** A save is running: the fields are read-only and a second `submit` is ignored. */
  readonly saving = this._saving.asReadonly();
  /** A failure that belongs to no field. */
  protected readonly generalError = signal<string | null>(null);

  /** Ticks on every value, status or touched change of any field, so the computeds below follow the form. */
  private readonly formChanges = toSignal(
    merge(...Object.values(this.form.controls).map((control) => control.events)).pipe(
      map(() => ({})),
    ),
    { initialValue: {} },
  );

  /** The error shown under each field: only once it was touched (or Save was pressed). */
  protected readonly errors = computed(() => {
    this.formChanges();
    return Object.fromEntries(FIELDS.map((field) => [field, this.shownError(field)])) as Record<
      Field,
      string | null
    >;
  });

  /**
   * `aria-required`, `aria-invalid` and `aria-describedby` of each field: its hint, plus its error while one shows.
   * Bound as attributes on the text inputs, and through PrimeNG's pass-through on the select.
   */
  protected readonly aria = computed(() => {
    const errors = this.errors();
    const attributes = (field: Field) => {
      const describedBy = [HINT_IDS[field], errors[field] ? errorId(field) : undefined].filter(
        (id) => id !== undefined,
      );
      return {
        'aria-required': REQUIRED.includes(field) ? 'true' : null,
        'aria-invalid': errors[field] ? 'true' : null,
        'aria-describedby': describedBy.length > 0 ? describedBy.join(' ') : null,
      };
    };
    return Object.fromEntries(FIELDS.map((field) => [field, attributes(field)])) as Record<
      Field,
      ReturnType<typeof attributes>
    >;
  });

  protected readonly descriptionLength = computed(() => {
    this.formChanges();
    return formatCount(this.form.controls.description.value.length);
  });

  ngOnInit(): void {
    const initial = this.initial();
    if (initial) {
      this.form.setValue({ ...initial, description: initial.description ?? '' });
    }
  }

  /**
   * Save pressed: invalid fields show their errors and the first one gets the focus; valid details go to `save`,
   * and any error it returns is shown. Ignored while a save is running.
   */
  async submit(save: SaveDetails): Promise<void> {
    if (this._saving()) return;
    const details = this.validDetails();
    if (!details) {
      this.form.markAllAsTouched();
      this.focusFirstError();
      return;
    }

    this._saving.set(true);
    this.generalError.set(null);
    let error: AppError | null;
    try {
      error = await save(details);
    } finally {
      this._saving.set(false);
    }
    if (error) this.showError(error);
  }

  /** Moves the focus to the first field (the dialog's step 2 opens here). */
  focus(): void {
    this.focusField('genre');
  }

  protected onEnter(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      event.preventDefault();
      this.submitted.emit();
    }
  }

  private validDetails(): StoreDetails | null {
    const { genre, price, stock, description } = this.form.getRawValue();
    if (this.form.invalid || !genre || price === null) return null;
    return { genre, price, stock: stock ?? 0, description };
  }

  private shownError(field: Field): string | null {
    const { touched, errors } = this.form.controls[field];
    if (!touched || !errors) return null;
    // Refused price text also leaves the value empty; "Enter a price." would hide what is actually wrong.
    const [message] = Object.values(errors['format'] ? { format: errors['format'] } : errors);
    return typeof message === 'string' ? message : null;
  }

  /** The API's answer to a save: field errors go under their fields, anything else above the buttons. */
  private showError(error: AppError): void {
    const unmatched: string[] = [];
    if (error.kind === 'validation') {
      for (const [key, messages] of Object.entries(error.fieldErrors)) {
        const field = FIELDS.find((name) => name === key);
        if (field) {
          const control = this.form.controls[field];
          control.setErrors({ server: messages.join(' ') });
          control.markAsTouched();
        } else {
          unmatched.push(...messages);
        }
      }
    }

    const hasFieldErrors = FIELDS.some((field) => this.form.controls[field].errors?.['server']);
    if (unmatched.length > 0) {
      this.generalError.set(unmatched.join('\n'));
    } else if (!hasFieldErrors) {
      this.generalError.set(errorText(error));
    }

    if (hasFieldErrors) {
      this.focusFirstError();
    } else {
      afterNextRender(() => this.generalMessage()?.nativeElement.focus(), {
        injector: this.injector,
      });
    }
  }

  private focusFirstError(): void {
    const field = FIELDS.find((name) => this.form.controls[name].invalid);
    if (field) this.focusField(field);
  }

  private focusField(field: Field): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#${controlId(field)}`)?.focus();
  }
}

function controlId(field: Field): string {
  return `book-${field}`;
}

function errorId(field: Field): string {
  return `book-${field}-error`;
}
