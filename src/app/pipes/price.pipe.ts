import { Pipe, PipeTransform } from '@angular/core';
import { environment } from '../../environments/environment';

@Pipe({
  name: 'appPrice',
  standalone: true
})
export class PricePipe implements PipeTransform {
  transform(value: number | undefined | null): string {
    if (value === undefined || value === null) return '';
    
    const symbol = environment.currencySymbol || '$';
    const formattedValue = value.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

    return `${symbol}${formattedValue}`;
  }
}
