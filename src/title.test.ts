import { expect, test } from 'vitest'
import { title } from './title'
test('uses the Russian course title', () => expect(title).toBe('Тренировка мозга'))
