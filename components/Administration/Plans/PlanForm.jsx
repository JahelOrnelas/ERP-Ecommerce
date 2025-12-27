'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, X, Plus, Lock, AlertCircle } from 'lucide-react';
import Card from '../../UI/Card/Card';
import TextInput from '../../UI/TextInput/TextInput';
import TextArea from '../../UI/TextArea/TextArea';
import Button from '../../UI/Button/Button';
import Select from '../../UI/Select/Select';
import CurrencyInput from '../../UI/CurrencyInput/CurrencyInput';
import NumberInput from '../../UI/NumberInput/NumberInput';
import Alert from '../../UI/Alert/Alert';
import { usePlanLimits } from '../../../hooks/usePlanLimits';
import { useGlobalToast } from '../../../contexts/ToastContext';
import styles from './PlanForm.module.css';

const PlanForm = ({ plan, onBack, onSave }) => {
  const { limits, loading: limitsLoading, fetchLimits, createPlan, updatePlan, canEditPlan, canEditPrice } = usePlanLimits();
  const { showSuccess, showError: showToastError } = useGlobalToast();
  
  const isEditing = !!plan;
  const isEditable = !isEditing || canEditPlan(plan);
  const canEditPriceField = !isEditing || canEditPrice(plan);
  
  // Estados del formulario
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    tag: '',
    description: '',
    price: '',
    billingCycle: 'MONTHLY',
    displayOrder: 0,
    isActive: true,
    benefits: [],
    limits: {}
  });

  const [newBenefit, setNewBenefit] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [showErrorAlert, setShowErrorAlert] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPriceWarning, setShowPriceWarning] = useState(true);

  // Cargar límites disponibles
  useEffect(() => {
    fetchLimits();
  }, [fetchLimits]);

  // Cargar datos del plan si estamos editando
  useEffect(() => {
    if (plan) {
      setFormData({
        code: plan.code || '',
        name: plan.name || '',
        tag: plan.tag || '',
        description: plan.description || '',
        price: plan.price || '',
        billingCycle: plan.billingCycle || 'MONTHLY',
        displayOrder: plan.displayOrder || 0,
        isActive: plan.isActive !== undefined ? plan.isActive : true,
        benefits: plan.benefits || [],
        limits: plan.limits ? Object.keys(plan.limits).reduce((acc, key) => {
          acc[key] = plan.limits[key].value;
          return acc;
        }, {}) : {}
      });
      // Mostrar advertencia de precio si no se puede editar
      setShowPriceWarning(!canEditPrice(plan));
    } else {
      setShowPriceWarning(false);
      // Si es nuevo, inicializar límites con valores por defecto
      if (limits.length > 0) {
        const defaultLimits = {};
        limits.forEach(category => {
          category.limits.forEach(limit => {
            defaultLimits[limit.code] = limit.defaultValue;
          });
        });
        setFormData(prev => ({ ...prev, limits: defaultLimits }));
      }
    }
  }, [plan, limits]);

  // Manejar cambios en campos básicos
  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Limpiar error del campo
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  // Manejar cambios en límites
  const handleLimitChange = (limitCode, value) => {
    setFormData(prev => ({
      ...prev,
      limits: {
        ...prev.limits,
        [limitCode]: value
      }
    }));
  };

  // Agregar beneficio
  const handleAddBenefit = () => {
    if (newBenefit.trim()) {
      setFormData(prev => ({
        ...prev,
        benefits: [...prev.benefits, newBenefit.trim()]
      }));
      setNewBenefit('');
    }
  };

  // Eliminar beneficio
  const handleRemoveBenefit = (index) => {
    setFormData(prev => ({
      ...prev,
      benefits: prev.benefits.filter((_, i) => i !== index)
    }));
  };

  // Validar formulario
  const validateForm = () => {
    const newErrors = {};

    if (!formData.code.trim()) {
      newErrors.code = 'El código es requerido';
    }

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido';
    }

    if (!formData.price || parseFloat(formData.price) <= 0) {
      newErrors.price = 'El precio debe ser mayor a 0';
    }

    if (!formData.billingCycle) {
      newErrors.billingCycle = 'El ciclo de facturación es requerido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Guardar plan
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSaving(true);
    setShowErrorAlert(false);
    setErrorMessage('');

    try {
      const planData = {
        ...formData,
        price: parseFloat(formData.price),
        displayOrder: parseInt(formData.displayOrder) || 0,
        limits: formData.limits || {} // Asegurar que los límites se envíen, incluso si está vacío
      };

      if (isEditing) {
        await updatePlan(plan.id, planData);
      } else {
        await createPlan(planData);
      }

      // Mostrar toast de éxito
      showSuccess(
        isEditing ? 'Plan Actualizado' : 'Plan Creado',
        isEditing 
          ? 'El plan se ha actualizado correctamente' 
          : 'El plan se ha creado correctamente'
      );

      if (onSave) {
        onSave();
      }
    } catch (err) {
      setErrorMessage(err.message);
      setShowErrorAlert(true);
      showToastError('Error al guardar plan', err.message || 'Ocurrió un error inesperado');
    } finally {
      setSaving(false);
    }
  };

  // Calcular precio mensual equivalente si es anual
  const monthlyEquivalent = formData.billingCycle === 'ANNUAL' && formData.price
    ? (parseFloat(formData.price) / 12).toFixed(2)
    : null;

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backButton} title="Volver a la lista">
          <ArrowLeft size={20} />
        </button>
        <div className={styles.titleSection}>
          <h1 className={styles.title}>
            {isEditing ? 'Editar Plan' : 'Crear Nuevo Plan'}
          </h1>
          <p className={styles.subtitle}>
            {isEditing
              ? 'Modifica la información del plan de suscripción'
              : 'Completa la información del nuevo plan de suscripción'}
          </p>
        </div>
      </div>

      {/* Advertencia si el precio no es editable */}
      {isEditing && !canEditPriceField && showPriceWarning && (
        <Alert
          type="warning"
          title="Precio no editable"
          message="El precio y ciclo de facturación no pueden ser modificados porque el plan tiene suscripciones activas o está sincronizado con Stripe. Puedes editar el nombre, descripción, beneficios y límites."
          open={showPriceWarning}
          onClose={() => setShowPriceWarning(false)}
        />
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className={styles.form}>
        {/* Sección 1: Información Básica */}
        <Card title="Información Básica" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formFieldFull}>
              <TextInput
                label="Nombre del Plan"
                value={formData.name}
                onChange={(value) => handleInputChange('name', value)}
                error={errors.name}
                placeholder="Ej: Plan Básico"
                required
                disabled={!isEditable}
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Código/Tag"
                value={formData.code}
                onChange={(value) => handleInputChange('code', value.toUpperCase())}
                error={errors.code}
                placeholder="Ej: BASIC"
                required
                disabled={!isEditable}
              />
            </div>

            <div className={styles.formField}>
              <TextInput
                label="Etiqueta (Badge)"
                value={formData.tag}
                onChange={(value) => handleInputChange('tag', value)}
                placeholder="Ej: Más Popular"
                disabled={!isEditable}
              />
            </div>

            <div className={styles.formField}>
              <NumberInput
                label="Orden de Visualización"
                value={formData.displayOrder}
                onChange={(e) => handleInputChange('displayOrder', e.target.value)}
                placeholder="0"
                min="0"
                allowDecimals={false}
                disabled={!isEditable}
              />
            </div>

            <div className={styles.formFieldFull}>
              <TextArea
                label="Descripción"
                value={formData.description}
                onChange={(value) => handleInputChange('description', value)}
                placeholder="Descripción del plan..."
                rows={3}
                disabled={!isEditable}
              />
            </div>

            <div className={styles.formFieldFull}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => handleInputChange('isActive', e.target.checked)}
                  disabled={!isEditable}
                />
                Plan activo
              </label>
              <p className={styles.helpText}>
                Los planes inactivos no estarán disponibles para nuevas suscripciones
              </p>
            </div>
          </div>
        </Card>

        {/* Sección 2: Precios */}
        <Card title="Precios" className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <CurrencyInput
                label="Precio"
                value={formData.price}
                onChange={(e) => handleInputChange('price', e.target.value)}
                error={errors.price}
                placeholder="0.00"
                required
                disabled={!canEditPriceField}
              />
            </div>

            <div className={styles.formField}>
              <Select
                label="Ciclo de Facturación"
                value={formData.billingCycle}
                onChange={(value) => handleInputChange('billingCycle', value)}
                error={errors.billingCycle}
                options={[
                  { value: 'MONTHLY', label: 'Mensual' },
                  { value: 'ANNUAL', label: 'Anual' }
                ]}
                required
                disabled={!canEditPriceField}
              />
            </div>
          </div>

          {monthlyEquivalent && (
            <div className={styles.infoBox}>
              <span className={styles.infoLabel}>Precio mensual equivalente:</span>
              <span className={styles.infoValue}>${monthlyEquivalent} MXN/mes</span>
            </div>
          )}
        </Card>

        {/* Sección 3: Beneficios para Landing */}
        <Card title="Beneficios para Landing" className={styles.card}>
          <p className={styles.sectionDescription}>
            Estos beneficios se mostrarán en la página de planes del landing
          </p>

          <div className={styles.benefitsList}>
            {formData.benefits.map((benefit, index) => (
              <div key={index} className={styles.benefitItem}>
                <span className={styles.benefitText}>{benefit}</span>
                {isEditable && (
                  <button
                    onClick={() => handleRemoveBenefit(index)}
                    className={styles.benefitRemove}
                    type="button"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {isEditable && (
            <div className={styles.benefitInput}>
              <TextInput
                value={newBenefit}
                onChange={(value) => setNewBenefit(value)}
                placeholder="Escribe un beneficio..."
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddBenefit();
                  }
                }}
              />
              <Button
                type="button"
                variant="primary"
                onClick={handleAddBenefit}
                icon={<Plus size={16} />}
              >
                Agregar
              </Button>
            </div>
          )}
        </Card>

        {/* Sección 4: Límites y Permisos */}
        <Card title="Límites y Permisos" className={styles.card}>
          <p className={styles.sectionDescription}>
            Define los límites y módulos disponibles para este plan
          </p>

          {limitsLoading ? (
            <div className={styles.loading}>Cargando límites...</div>
          ) : (
            <div className={styles.limitsContainer}>
              {limits.map((category) => (
                <div key={category.category} className={styles.limitCategory}>
                  <h3 className={styles.categoryTitle}>{category.label}</h3>
                  
                  <div className={styles.limitsGrid}>
                    {category.limits.map((limit) => (
                      <div key={limit.code} className={styles.limitItem}>
                        <div className={styles.limitHeader}>
                          <label htmlFor={limit.code} className={styles.limitLabel}>
                            {limit.metadata?.icon && (
                              <span className={styles.limitIcon}>{limit.metadata.icon}</span>
                            )}
                            {limit.name}
                          </label>
                          {limit.description && (
                            <span className={styles.limitDescription}>{limit.description}</span>
                          )}
                        </div>

                        {limit.type === 'NUMERIC' ? (
                          <NumberInput
                            label=""
                            value={formData.limits[limit.code] || limit.defaultValue}
                            onChange={(e) => handleLimitChange(limit.code, e.target.value)}
                            min={limit.metadata?.min}
                            max={limit.metadata?.max}
                            step={limit.metadata?.step || 1}
                            allowDecimals={limit.metadata?.decimals !== undefined ? limit.metadata.decimals > 0 : false}
                            decimals={limit.metadata?.decimals || 0}
                            disabled={!isEditable}
                          />
                        ) : limit.type === 'BOOLEAN' ? (
                          <label className={styles.switchLabel}>
                            <input
                              id={limit.code}
                              type="checkbox"
                              checked={formData.limits[limit.code] === 'true'}
                              onChange={(e) => handleLimitChange(limit.code, String(e.target.checked))}
                              className={styles.switch}
                              disabled={!isEditable}
                            />
                            <span className={styles.switchSlider}></span>
                          </label>
                        ) : (
                          <TextInput
                            label=""
                            value={formData.limits[limit.code] || limit.defaultValue}
                            onChange={(value) => handleLimitChange(limit.code, value)}
                            disabled={!isEditable}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Actions */}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={saving}
            icon={<X size={16} />}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={saving}
            loading={saving}
            icon={<Save size={16} />}
          >
            {saving ? 'Guardando...' : isEditing ? 'Actualizar Plan' : 'Crear Plan'}
          </Button>
        </div>
      </form>

      {/* Alert de error */}
      {showErrorAlert && (
        <Alert
          type="error"
          title="Error al guardar plan"
          message={errorMessage}
          onClose={() => setShowErrorAlert(false)}
          open={showErrorAlert}
        />
      )}
    </div>
  );
};

export default PlanForm;
