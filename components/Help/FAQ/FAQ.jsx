'use client';

import React, { useState, useMemo } from 'react';
import { Search, ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import { FAQ_MODULES, searchFAQ } from '../../../lib/help/faq-data';
import styles from './FAQ.module.css';

const FAQ = ({ onNeedSupport }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedItems, setExpandedItems] = useState(new Set());
  const [selectedModule, setSelectedModule] = useState(null);

  // Filtrar preguntas según búsqueda o módulo seleccionado
  const filteredModules = useMemo(() => {
    if (searchTerm.trim()) {
      const searchResults = searchFAQ(searchTerm);
      // Agrupar resultados por módulo
      const grouped = {};
      searchResults.forEach(item => {
        const module = FAQ_MODULES.find(m => m.id === item.module);
        if (module) {
          if (!grouped[module.id]) {
            grouped[module.id] = { ...module, questions: [] };
          }
          grouped[module.id].questions.push(item);
        }
      });
      return Object.values(grouped);
    }

    if (selectedModule) {
      return FAQ_MODULES.filter(m => m.id === selectedModule);
    }

    return FAQ_MODULES;
  }, [searchTerm, selectedModule]);

  const toggleItem = (itemId) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedModule(null);
  };

  // Función para procesar texto y convertir **texto** a negrita
  const formatAnswer = (text) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const boldText = part.slice(2, -2); // Remover los asteriscos
        return <strong key={index}>{boldText}</strong>;
      }
      return part;
    });
  };

  return (
    <div className={styles.faqContainer}>
      {/* Fixed Search Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrapper}>
          <Search size={20} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Buscar en preguntas frecuentes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
          {searchTerm && (
            <button
              onClick={clearFilters}
              className={styles.clearButton}
              aria-label="Limpiar búsqueda"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Module Filter - Not Fixed */}
      <div className={styles.moduleFilter}>
        <button
          className={`${styles.moduleButton} ${selectedModule === null ? styles.moduleButtonActive : ''}`}
          onClick={() => !searchTerm && setSelectedModule(null)}
          disabled={!!searchTerm}
        >
          Todos
        </button>
        {FAQ_MODULES.map(module => (
          <button
            key={module.id}
            className={`${styles.moduleButton} ${selectedModule === module.id ? styles.moduleButtonActive : ''}`}
            onClick={() => !searchTerm && setSelectedModule(module.id)}
            disabled={!!searchTerm}
          >
            {module.name}
          </button>
        ))}
      </div>

      {/* Scrollable Results */}
      <div className={styles.results}>
        {filteredModules.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyText}>
              No se encontraron preguntas que coincidan con tu búsqueda.
            </p>
            <button
              onClick={onNeedSupport}
              className={styles.supportButton}
            >
              <MessageSquare size={18} />
              <span>Crear ticket de soporte</span>
            </button>
          </div>
        ) : (
          filteredModules.map(module => (
            <div key={module.id} className={styles.moduleSection}>
              <h3 className={styles.moduleTitle}>{module.name}</h3>
              <div className={styles.questionsList}>
                {module.questions.map(item => {
                  const isExpanded = expandedItems.has(item.id);
                  return (
                    <div key={item.id} className={styles.questionItem}>
                      <button
                        className={styles.questionButton}
                        onClick={() => toggleItem(item.id)}
                      >
                        <span className={styles.questionText}>{item.question}</span>
                        {isExpanded ? (
                          <ChevronUp size={20} className={styles.chevron} />
                        ) : (
                          <ChevronDown size={20} className={styles.chevron} />
                        )}
                      </button>
                      {isExpanded && (
                        <div className={styles.answerContainer}>
                          <div className={styles.answer}>
                            {item.answer.split('\n').map((line, idx) => (
                              <React.Fragment key={idx}>
                                {formatAnswer(line)}
                                {idx < item.answer.split('\n').length - 1 && <br />}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Help Section */}
      {filteredModules.length > 0 && (
        <div className={styles.helpSection}>
          <p className={styles.helpText}>
            ¿No encontraste lo que buscabas?
          </p>
          <button
            onClick={onNeedSupport}
            className={styles.supportButton}
          >
            <MessageSquare size={18} />
            <span>Crear ticket de soporte</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default FAQ;
