import { useEffect, useRef } from 'react';
import type { ImportedStudent } from '../../services/teamproject';
import { CloseIcon } from '../common/Icons/Icons';
import './Modal.css';
import './ImportedStudentsModal.css';

interface ImportedStudentsModalProps {
  students: ImportedStudent[];
  onClose: () => void;
}

export default function ImportedStudentsModal({ students, onClose }: ImportedStudentsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return (
    <dialog ref={dialogRef} className="modal-container imported-students-modal"
      aria-labelledby="imported-students-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="imported-students-content">
        <div className="imported-students-header">
          <h2 id="imported-students-title">Созданные студенты ({students.length})</h2>
          <button type="button" className="modal-close-circle" aria-label="Закрыть список студентов" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <p className="imported-students-description">Студенты, добавленные при последнем импорте.</p>
        <ul className="imported-students-list">
          {students.map(student => (
            <li className="imported-students-item" key={student.id}>
              <span className="imported-students-name">{student.name}</span>
              <span className="imported-students-group">{student.group || 'Группа не указана'}</span>
              <span className="imported-students-id" title={student.id}>#{student.id.slice(-4)}</span>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
