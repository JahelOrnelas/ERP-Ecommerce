'use client'

import React, { useState, useRef, useEffect } from 'react'
import styles from './Tooltip.module.css'

const Tooltip = ({
  children,
  content,
  position = 'top',
  delay = 200,
  disabled = false
}) => {
  const [isVisible, setIsVisible] = useState(false)
  const [tooltipPosition, setTooltipPosition] = useState(position)
  const tooltipRef = useRef(null)
  const wrapperRef = useRef(null)
  const timeoutRef = useRef(null)

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const handleMouseEnter = () => {
    if (disabled || !content) return

    timeoutRef.current = setTimeout(() => {
      setIsVisible(true)
      adjustPosition()
    }, delay)
  }

  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }
    setIsVisible(false)
  }

  const adjustPosition = () => {
    if (!tooltipRef.current || !wrapperRef.current) return

    const tooltip = tooltipRef.current
    const wrapper = wrapperRef.current
    const rect = wrapper.getBoundingClientRect()
    const tooltipRect = tooltip.getBoundingClientRect()

    let newPosition = position
    const space = {
      top: rect.top,
      bottom: window.innerHeight - rect.bottom,
      left: rect.left,
      right: window.innerWidth - rect.right
    }

    // Ajustar posición si no hay espacio suficiente
    if (position === 'top' && space.top < tooltipRect.height + 8) {
      newPosition = 'bottom'
    } else if (position === 'bottom' && space.bottom < tooltipRect.height + 8) {
      newPosition = 'top'
    } else if (position === 'left' && space.left < tooltipRect.width + 8) {
      newPosition = 'right'
    } else if (position === 'right' && space.right < tooltipRect.width + 8) {
      newPosition = 'left'
    }

    setTooltipPosition(newPosition)
  }

  if (!content || disabled) {
    return children
  }

  return (
    <div
      ref={wrapperRef}
      className={styles.tooltipWrapper}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
      {isVisible && (
        <div
          ref={tooltipRef}
          className={`${styles.tooltip} ${styles[tooltipPosition]}`}
        >
          <div className={styles.tooltipContent}>
            {content}
          </div>
          <div className={`${styles.tooltipArrow} ${styles[`arrow${tooltipPosition.charAt(0).toUpperCase() + tooltipPosition.slice(1)}`]}`} />
        </div>
      )}
    </div>
  )
}

export default Tooltip
