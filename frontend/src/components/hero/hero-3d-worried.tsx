'use client'

import type { MotionValue } from 'motion/react'
import { Hero3DPeople } from './hero-3d-people'

export function Hero3DWorried(props: {
  y?: MotionValue<number>
  opacity?: MotionValue<number>
}) {
  return <Hero3DPeople parallaxY={props.y} parallaxOpacity={props.opacity} />
}
