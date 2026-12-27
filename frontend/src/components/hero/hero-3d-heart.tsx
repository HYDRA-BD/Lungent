'use client'

import type { MotionValue } from 'motion/react'
import { Hero3DLungs } from './hero-3d-lungs'

export function Hero3DHeart(props: {
  y?: MotionValue<number>
  opacity?: MotionValue<number>
}) {
  return <Hero3DLungs parallaxY={props.y} parallaxOpacity={props.opacity} />
}
