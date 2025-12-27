'use client'

import React, { useState, useEffect } from 'react'
import { ArrowLeft, Save, X } from 'lucide-react'
import Card from '../../UI/Card/Card'
import TextInput from '../../UI/TextInput/TextInput'
import NumberInput from '../../UI/NumberInput/NumberInput'
import Button from '../../UI/Button/Button'
import Alert from '../../UI/Alert/Alert'
import { useGlobalToast } from '../../../contexts/ToastContext'
import styles from './StampPackageForm.module.css'

const StampPackageForm = ({ packageData, onSuccess, onCancel }) => {
  const { showSuccess, showError } = useGlobalToast()
  const [formData, setFormData] = useState({
    name: '',
    quantity: '',
    price: '',
    displayOrder: '0',
    isActive: true
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [showErrorAlert, setShowErrorAlert] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (packageData) {
      setFormData({
        name: packageData.name || '',
        quantity: packageData.quantity?.toString() || '',
        price: packageData.price?.toString() || '',
        displayOrder: packageData.displayOrder?.toString() || '0',
        isActive: packageData.isActive !== undefined ? packageData.isActive : true
      })
    }
  }, [packageData])

  const validate = () => {
    const newErrors = {}

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido'
    }

    if (!formData.quantity || parseInt(formData.quantity) <= 0) {
      newErrors.quantity = 'La cantidad debe ser mayor a 0'
    }

    if (!formData.price || parseFloat(formData.price) <= 0) {
      newErrors.price = 'El precio debe ser mayor a 0'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!validate()) {
      setShowErrorAlert(true)
      setErrorMessage('Por favor, corrige los errores en el formulario')
      return
    }

    setIsSubmitting(true)
    setShowErrorAlert(false)

    try {
      const url = packageData
        ? `/api/admin/stamp-packages/${packageData.id}`
        : '/api/admin/stamp-packages'

      const method = packageData ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: formData.name,
          quantity: parseInt(formData.quantity),
          price: parseFloat(formData.price),
          displayOrder: parseInt(formData.displayOrder),
          isActive: formData.isActive
        })
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Error al guardar el paquete')
      }

      showSuccess(packageData ? 'Paquete actualizado exitosamente' : 'Paquete creado exitosamente')
      onSuccess()
    } catch (error) {
      console.error('Error saving package:', error)
      setShowErrorAlert(true)
      setErrorMessage(error.message || 'Error al guardar el paquete')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }))
    }
    if (showErrorAlert) {
      setShowErrorAlert(false)
    }
  }

  const pricePerStamp = formData.quantity && formData.price
    ? (parseFloat(formData.price) / parseInt(formData.quantity)).toFixed(2)
    : '0.00'

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button className={styles.backButton} onClick={onCancel}>
          <ArrowLeft size={20} />
          Volver
        </button>
        <h2 className={styles.title}>
          {packageData ? 'Editar Paquete de Timbres' : 'Nuevo Paquete de Timbres'}
        </h2>
      </div>

      {showErrorAlert && (
        <Alert
          type="error"
          message={errorMessage}
          onClose={() => setShowErrorAlert(false)}
          className={styles.alert}
        />
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <Card className={styles.card}>
          <h3 className={styles.sectionTitle}>Información del Paquete</h3>

          <div className={styles.formGrid}>
            <TextInput
              label="Nombre del Paquete"
              value={formData.name}
              onChange={(value) => handleChange('name', value)}
              error={errors.name}
              required
              placeholder="Ej: Paquete de 100 timbres"
              disabled={isSubmitting}
            />

            <div className={styles.row}>
              <NumberInput
                label="Cantidad de Timbres"
                value={formData.quantity}
                onChange={(e) => handleChange('quantity', e.target.value)}
                error={errors.quantity}
                required
                min={1}
                step={1}
                placeholder="100"
                disabled={isSubmitting}
              />

              <NumberInput
                label="Precio (MXN)"
                value={formData.price}
                onChange={(e) => handleChange('price', e.target.value)}
                error={errors.price}
                required
                min={0.01}
                step={0.01}
                allowDecimals={true}
                decimals={2}
                placeholder="1000.00"
                disabled={isSubmitting}
              />
            </div>

            {formData.quantity && formData.price && (
              <div className={styles.infoBox}>
                <strong>Precio por timbre:</strong> ${pricePerStamp} MXN
              </div>
            )}

            <div className={styles.row}>
              <NumberInput
                label="Orden de Visualización"
                value={formData.displayOrder}
                onChange={(e) => handleChange('displayOrder', e.target.value)}
                min={0}
                step={1}
                disabled={isSubmitting}
              />

              <div className={styles.checkboxGroup}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => handleChange('isActive', e.target.checked)}
                    disabled={isSubmitting}
                  />
                  <span>Paquete activo</span>
                </label>
              </div>
            </div>
          </div>
        </Card>

        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            disabled={isSubmitting}
            icon={<X size={18} />}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting}
            icon={<Save size={18} />}
            loading={isSubmitting}
          >
            {isSubmitting
              ? (packageData ? 'Actualizando...' : 'Creando...')
              : (packageData ? 'Actualizar Paquete' : 'Crear Paquete')
            }
          </Button>
        </div>
      </form>
    </div>
  )
}

export default StampPackageForm
