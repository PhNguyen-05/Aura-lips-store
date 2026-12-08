import { Button, Modal } from 'react-bootstrap';

export default function AuthNoticeModal({ show, title, message, variant = 'success', confirmLabel = 'Đã hiểu', onConfirm, onHide }) {
    const icon = variant === 'danger' ? 'bi-exclamation-circle-fill' : variant === 'warning' ? 'bi-envelope-exclamation-fill' : 'bi-check-circle-fill';
    return (
        <Modal show={show} onHide={onHide} centered className="aura-auth-notice-modal" aria-labelledby="aura-auth-notice-title">
            <Modal.Body className="text-center p-4 p-md-5">
                <span className={`aura-auth-notice-icon ${variant}`}><i className={`bi ${icon}`} /></span>
                <h2 id="aura-auth-notice-title" className="font-display mt-3 mb-2">{title}</h2>
                <p className="aura-auth-notice-message mb-4">{message}</p>
                <Button className="btn-aura px-4" onClick={onConfirm || onHide}>{confirmLabel}</Button>
            </Modal.Body>
        </Modal>
    );
}
