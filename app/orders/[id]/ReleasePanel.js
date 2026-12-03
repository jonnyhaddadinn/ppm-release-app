'use client';
// Release panel: pick who is releasing, then confirm in a dialog.
// The dialog form submits to the server action, which re-checks every rule.
import { useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { releaseOrder } from './actions';

function ConfirmButton({ units }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'Releasing…' : `Release ${units} units`}
    </button>
  );
}

export default function ReleasePanel({ order, releasers, materials, canRelease }) {
  const dialogRef = useRef(null);
  const selectRef = useRef(null);
  const [employeeId, setEmployeeId] = useState('');
  const [error, setError] = useState('');

  const releaser = releasers.find((e) => String(e.employee_id) === employeeId);
  const last = String(order.quantity_planned).padStart(3, '0');
  const firstBarcode = `PI-${order.production_order_id}-001`;
  const lastBarcode = `PI-${order.production_order_id}-${last}`;

  function openConfirm() {
    if (!employeeId) {
      setError('Select who is releasing this order.');
      selectRef.current?.focus();
      return;
    }
    setError('');
    dialogRef.current?.showModal();
  }

  return (
    <div>
      <label htmlFor="released_by" className="field-label">
        Released by (planner or supervisor)
      </label>
      <select
        id="released_by"
        ref={selectRef}
        value={employeeId}
        onChange={(e) => {
          setEmployeeId(e.target.value);
          if (e.target.value) setError('');
        }}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? 'released_by_error' : undefined}
        disabled={!canRelease}
      >
        <option value="">Select an employee</option>
        {releasers.map((e) => (
          <option key={e.employee_id} value={e.employee_id}>
            {e.employee_name} ({e.role}, ID {e.employee_id})
          </option>
        ))}
      </select>
      {error && (
        <p id="released_by_error" className="field-error" role="alert">
          {error}
        </p>
      )}

      <button type="button" className="btn btn-primary btn-wide" onClick={openConfirm} disabled={!canRelease}>
        Release to shop floor
      </button>

      <dialog ref={dialogRef} aria-labelledby="confirm_title" className="confirm-dialog">
        <form action={releaseOrder}>
          <h2 id="confirm_title">Release {order.production_order_id} to the shop floor?</h2>
          <p>
            {order.item_name} ({order.item_code}), routing revision {order.revision_no}.
          </p>
          <p className="label">This will:</p>
          <ul>
            <li>Change the status from Planned to Released</li>
            <li>Record the release time and that {releaser?.employee_name ?? 'the selected employee'} released it</li>
            <li>
              Reserve materials:{' '}
              {materials.map((m) => `${m.required} × ${m.item_code}`).join(', ')}
            </li>
            <li>
              Create {order.quantity_planned} units with barcodes {firstBarcode} to {lastBarcode}
            </li>
          </ul>
          <p className="note">A released order can't be released again or undone from this screen.</p>
          <input type="hidden" name="production_order_id" value={order.production_order_id} />
          <input type="hidden" name="released_by_employee_id" value={employeeId} />
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={() => dialogRef.current?.close()}>
              Cancel
            </button>
            <ConfirmButton units={order.quantity_planned} />
          </div>
        </form>
      </dialog>
    </div>
  );
}
