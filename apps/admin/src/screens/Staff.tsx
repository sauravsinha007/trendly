import {
  staffRoleNames,
  staffRoleSchema,
  type Staff,
  type StaffRole,
  type StaffUpdate,
} from '@trendly/shared';
import { useState } from 'react';
import { api } from '../api';
import { useStaff } from '../session';
import { Loaded, messageOf, NoticeLine, useLoad, type Notice } from '../ui';

function RoleOptions() {
  return staffRoleSchema.options.map((role) => (
    <option key={role} value={role}>
      {staffRoleNames[role]}
    </option>
  ));
}

/** Who may use this panel, and what each person may do (A1, A17). New people are registered through the API. */
export function StaffScreen() {
  const { state, reload } = useLoad(api.listStaff);
  const [notice, setNotice] = useState<Notice | null>(null);

  async function change(person: Staff, update: StaffUpdate, done: string) {
    setNotice(null);
    try {
      await api.updateStaff(person.id, update);
      setNotice({ kind: 'done', text: done });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    }
    reload();
  }

  return (
    <>
      <h1>Staff</h1>
      <NoticeLine notice={notice} />
      <Loaded state={state} reload={reload}>
        {(staff) => <StaffTable staff={staff} onChange={change} />}
      </Loaded>
    </>
  );
}

function StaffTable({
  staff,
  onChange,
}: {
  staff: Staff[];
  onChange: (person: Staff, update: StaffUpdate, done: string) => void;
}) {
  const { me } = useStaff();
  return (
    <div className="table" tabIndex={0} role="region" aria-label="Staff list">
      <table>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Email</th>
            <th scope="col">Role</th>
            <th scope="col">Account</th>
          </tr>
        </thead>
        <tbody>
          {staff.map((person) => (
            <tr key={person.id}>
              <th scope="row">{person.name}</th>
              <td>{person.email}</td>
              {person.id === me.id ? (
                <>
                  <td>{staffRoleNames[person.role]}</td>
                  <td className="hint">This is you</td>
                </>
              ) : (
                <>
                  <td>
                    <select
                      aria-label={`Role of ${person.name}`}
                      value={person.role}
                      onChange={(event) => {
                        const role = event.target.value as StaffRole;
                        onChange(person, { role }, `${person.name} is now ${staffRoleNames[role]}.`);
                      }}
                    >
                      <RoleOptions />
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(
                          person,
                          { active: !person.active },
                          person.active ? `${person.name} can no longer use the admin panel.` : `${person.name} has access again.`,
                        )
                      }
                    >
                      {person.active ? 'Switch off' : 'Switch on'}
                      <span className="visually-hidden"> {person.name}</span>
                    </button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
