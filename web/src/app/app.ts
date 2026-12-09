import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Body } from '@presentation/shell/body/body';
import { Footer } from '@presentation/shell/footer/footer';
import { Header } from '@presentation/shell/header/header';

/** Root: exactly three siblings (spec). They share state through stores, never through inputs or outputs. */
@Component({
  selector: 'app-root',
  imports: [Header, Body, Footer],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-screen flex-col' },
})
export class App {}
