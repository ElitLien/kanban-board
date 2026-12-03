import { type UseMutationResult } from "@tanstack/react-query";
import Modal from "../Modal";

interface Props {
  open: boolean;
  onClose: () => void;
  itemType: "project" | "task";
  itemName: string;
  itemId: number;
  result: UseMutationResult<unknown, Error, { id: number }, unknown>;
}

const LABELS: Record<Props["itemType"], { title: string; extra: string }> = {
  project: { title: "Delete project?", extra: " together with all its tasks" },
  task: { title: "Delete task?", extra: " together with all its comments" },
};

function DeleteModal({ open, onClose, itemType, itemName, itemId, result }: Props) {
  const label = LABELS[itemType];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={label.title}
      footer={
        <>
          <button type="button" className="btn-cancel" onClick={onClose} disabled={result.isPending}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => result.mutate({ id: itemId })}
            disabled={result.isPending}
          >
            {result.isPending ? "Deleting…" : "Delete"}
          </button>
        </>
      }
    >
      <div className="delete-confirm">
        <span className="delete-confirm__icon" aria-hidden="true">
          🗑
        </span>
        <p className="delete-confirm__text">
          <b>"{itemName}"</b> will be permanently deleted{label.extra}. This action cannot be undone.
        </p>
      </div>
    </Modal>
  );
}

export default DeleteModal;
