import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-body',
  templateUrl: './body.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-1' },
})
export class Body {}
