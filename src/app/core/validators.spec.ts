import { FormControl } from '@angular/forms';
import { nonBlankValidator } from './validators';

describe('nonBlankValidator', () => {
  it('returns required error for empty and whitespace-only strings', () => {
    expect(nonBlankValidator(new FormControl(''))).toEqual({ required: true });
    expect(nonBlankValidator(new FormControl('   \t\n  '))).toEqual({ required: true });
  });

  it('returns null for strings containing non-whitespace characters', () => {
    expect(nonBlankValidator(new FormControl('SSD Samsung'))).toBeNull();
    expect(nonBlankValidator(new FormControl('  a  '))).toBeNull();
  });

  it('returns required error for non-string values', () => {
    expect(nonBlankValidator(new FormControl(null))).toEqual({ required: true });
  });
});
