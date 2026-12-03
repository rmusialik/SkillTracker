import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';

@Component({
  selector: 'app-search-input',
  imports: [ReactiveFormsModule],
  template: `
    <input
      type="search"
      class="search-input"
      [formControl]="control"
      [placeholder]="placeholder()"
      [attr.aria-label]="ariaLabel()"
    />
  `,
  styles: `
    :host {
      display: block;
    }

    .search-input {
      width: 100%;
      padding: 0.45rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: 0;
      background: var(--surface);
      font-size: 0.9rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchInputComponent {
  readonly placeholder = input('Search...');
  readonly ariaLabel = input('Search');
  readonly searchChange = output<string>();

  readonly control = new FormControl('', { nonNullable: true });

  constructor() {
    this.control.valueChanges
      .pipe(debounceTime(200), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.searchChange.emit(value));
  }
}
