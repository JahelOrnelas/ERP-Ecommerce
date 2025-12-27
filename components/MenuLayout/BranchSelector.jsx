import React, { useState, useEffect, useRef } from 'react'
import { Building, ChevronDown, Check } from 'lucide-react'
import { useUser } from '../../contexts/UserContext'
import styles from './styles/MenuLayout.module.css'

const BranchSelector = ({ isCollapsed = false, isChip = false }) => {
  const { activeBranch, allowedBranches, switchBranch } = useUser()
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const dropdownRef = useRef(null)

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleBranchSelect = async (branchId) => {
    if (branchId === activeBranch?.id) {
      setIsOpen(false)
      return
    }

    setIsLoading(true)
    try {
      const success = await switchBranch(branchId)
      if (success) {
        setIsOpen(false)
      }
    } catch (error) {
      console.error('Error switching branch:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const toggleDropdown = () => {
    if (!isLoading) {
      setIsOpen(!isOpen)
    }
  }

  // Si no hay sucursales permitidas, no mostrar el selector
  if (!allowedBranches || allowedBranches.length === 0) {
    return null
  }

  // Modo chip para topbar
  if (isChip) {
    return (
      <div className={`${styles.branchChip} ${styles.tooltip} ${isOpen ? styles.dropdownOpen : ''}`} ref={dropdownRef}>
        <button
          onClick={toggleDropdown}
          disabled={isLoading}
          className={`${styles.branchChipButton} ${isOpen ? styles.open : ''} ${isLoading ? styles.loading : ''}`}
        >
          <Building size={14} className={styles.branchChipIcon} />
          <span className={styles.branchChipName}>
            {activeBranch?.name || 'Seleccionar sucursal'}
          </span>
          {allowedBranches.length > 1 && (
            <ChevronDown size={12} className={`${styles.branchChipChevron} ${isOpen ? styles.open : ''}`} />
          )}
          {isLoading && (
            <div className={styles.branchLoading}>
              <div className={styles.spinner}></div>
            </div>
          )}
        </button>
        <div className={styles.branchChipTooltip}>
          Seleccionar sucursal
        </div>

        {isOpen && (
          <div className={styles.branchChipDropdown}>
            {allowedBranches.map((branch) => (
              <button
                key={branch.id}
                onClick={() => handleBranchSelect(branch.id)}
                className={`${styles.branchDropdownItem} ${branch.id === activeBranch?.id ? styles.active : ''
                  }`}
              >
                <div className={styles.branchDropdownItemContent}>
                  <div className={styles.branchDropdownItemInfo}>
                    <span className={styles.branchDropdownItemName}>{branch.name}</span>
                    <span className={styles.branchDropdownItemCode}>{branch.code}</span>
                  </div>
                  {branch.id === activeBranch?.id && (
                    <Check size={16} className={styles.branchDropdownItemCheck} />
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  // Modo original para sidebar
  // Si solo hay una sucursal, mostrar solo el nombre sin dropdown
  if (allowedBranches.length === 1) {
    const branch = allowedBranches[0]
    return (
      <div className={`${styles.branchSelector} ${isCollapsed ? styles.collapsed : ''}`}>
        <div className={styles.branchBadge}>
          <Building size={16} className={styles.branchIcon} />
          {!isCollapsed && (
            <span className={styles.branchName}>{branch.name}</span>
          )}
        </div>
        {isCollapsed && (
          <div className={styles.tooltipContent}>
            {branch.name}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`${styles.branchSelector} ${isCollapsed ? styles.collapsed : ''}`} ref={dropdownRef}>
      <button
        onClick={toggleDropdown}
        disabled={isLoading}
        className={`${styles.branchBadge} ${isOpen ? styles.open : ''} ${isLoading ? styles.loading : ''}`}
      >
        <Building size={16} className={styles.branchIcon} />
        {!isCollapsed && (
          <>
            <span className={styles.branchName}>
              {activeBranch?.name || 'Seleccionar sucursal'}
            </span>
            <ChevronDown size={14} className={`${styles.branchChevron} ${isOpen ? styles.open : ''}`} />
          </>
        )}
        {isLoading && (
          <div className={styles.branchLoading}>
            <div className={styles.spinner}></div>
          </div>
        )}
      </button>

      {isOpen && (
        <div className={`${styles.branchDropdown} ${isCollapsed ? styles.collapsed : ''}`}>
          {allowedBranches.map((branch) => (
            <button
              key={branch.id}
              onClick={() => handleBranchSelect(branch.id)}
              className={`${styles.branchDropdownItem} ${branch.id === activeBranch?.id ? styles.active : ''
                }`}
            >
              <div className={styles.branchDropdownItemContent}>
                <div className={styles.branchDropdownItemInfo}>
                  <span className={styles.branchDropdownItemName}>{branch.name}</span>
                  <span className={styles.branchDropdownItemCode}>{branch.code}</span>
                </div>
                {branch.id === activeBranch?.id && (
                  <Check size={16} className={styles.branchDropdownItemCheck} />
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {isCollapsed && isOpen && (
        <div className={styles.tooltipContent}>
          <div className={styles.branchTooltipTitle}>Sucursales</div>
          {allowedBranches.map((branch) => (
            <div
              key={branch.id}
              className={`${styles.branchTooltipItem} ${branch.id === activeBranch?.id ? styles.active : ''
                }`}
              onClick={() => handleBranchSelect(branch.id)}
            >
              {branch.name}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default BranchSelector
