import { TestBed } from '@angular/core/testing';

import { BrowserStorage } from './browser-storage';

describe('BrowserStorage', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
    });

    it('keeps a value and gives it back, null for a key never written', () => {
        const storage = TestBed.inject(BrowserStorage);

        expect(storage.write('hmi.test', 'dark')).toBe(true);
        expect(storage.read('hmi.test')).toBe('dark');
        expect(storage.read('hmi.missing')).toBeNull();

        storage.remove('hmi.test');
        expect(storage.read('hmi.test')).toBeNull();
    });

    it('goes on without storage when the browser blocks it: read gives null, write gives false, nothing throws', () => {
        const blocked = (): never => {
            throw new DOMException('Storage is blocked', 'SecurityError');
        };
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
        const storage = TestBed.inject(BrowserStorage);

        expect(storage.write('hmi.test', 'dark')).toBe(false);
        expect(storage.read('hmi.test')).toBeNull();
        expect(() => {
            storage.remove('hmi.test');
        }).not.toThrow();
    });
});
