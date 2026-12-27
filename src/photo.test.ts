import { expect, it } from 'vitest'
import { fitSize } from './photo'

it('긴 변만 1600으로 맞추고, 작은 사진은 키우지 않는다', () => {
  expect(fitSize(4032, 3024)).toEqual({ width: 1600, height: 1200 })
  expect(fitSize(3024, 4032)).toEqual({ width: 1200, height: 1600 })
  expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 })
})
