import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BookGrid } from '@presentation/books/book-grid/book-grid';

@Component({
  selector: 'app-body',
  imports: [BookGrid],
  templateUrl: './body.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-1' },
})
export class Body {}
