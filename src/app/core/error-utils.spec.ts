import { extractErrorMessage, isRecord } from './error-utils';

describe('error-utils', () => {
  describe('isRecord', () => {
    it('returns true for plain objects', () => {
      expect(isRecord({})).toBe(true);
      expect(isRecord({ a: 1 })).toBe(true);
    });

    it('returns false for null, arrays, and primitives', () => {
      expect(isRecord(null)).toBe(false);
      expect(isRecord(undefined)).toBe(false);
      expect(isRecord([])).toBe(false);
      expect(isRecord('text')).toBe(false);
      expect(isRecord(42)).toBe(false);
      expect(isRecord(true)).toBe(false);
    });
  });

  describe('extractErrorMessage', () => {
    it('returns Error message when non-empty', () => {
      expect(extractErrorMessage(new Error('Network down'), 'Fallback')).toBe('Network down');
    });

    it('returns fallback when Error message is blank', () => {
      expect(extractErrorMessage(new Error('   '), 'Fallback')).toBe('Fallback');
    });

    it('extracts message or error field from plain objects', () => {
      expect(extractErrorMessage({ message: 'DB failure' }, 'Fallback')).toBe('DB failure');
      expect(extractErrorMessage({ error: 'Forbidden' }, 'Fallback')).toBe('Forbidden');
      expect(extractErrorMessage({ message: '  ', error: 'Secondary' }, 'Fallback')).toBe(
        'Secondary',
      );
    });

    it('returns fallback for unknown values without valid message', () => {
      expect(extractErrorMessage('raw string', 'Fallback')).toBe('Fallback');
      expect(extractErrorMessage(null, 'Fallback')).toBe('Fallback');
      expect(extractErrorMessage({ code: 500 }, 'Fallback')).toBe('Fallback');
    });
  });
});
