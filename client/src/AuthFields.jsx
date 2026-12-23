import React, { useState } from 'react';
import { Eye, EyeOff, Check, Circle } from 'lucide-react';
import { passwordRules, validateAuth } from '../../shared/validation.js';
import './auth-fields.css';

export default function AuthFields({ mode, errors }) {
  const [values, setValues] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [touched, setTouched] = useState({});
  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const creatingPassword = mode === 'signup' || mode === 'reset';
  const localErrors = validateAuth(mode, values);
  function fieldError(name) {
    return touched[name] || errors[name] ? localErrors[name] : '';
  }
  function update(name, value) { setValues(old => ({ ...old, [name]: value })); }
  function blur(name) { setTouched(old => ({ ...old, [name]: true })); }
  function message(name) {
    const error = fieldError(name);
    return error ? <small className="field-error" id={name + '-error'}>{error}</small> : null;
  }
  function inputProps(name) {
    return {
      name, value: values[name], onChange: e => update(name, e.target.value), onBlur: () => blur(name),
      'aria-invalid': Boolean(fieldError(name)), 'aria-describedby': fieldError(name) ? name + '-error' : undefined,
    };
  }
  return <>
    {mode === 'signup' && <div className="auth-field"><label>Full name<input {...inputProps('name')} required maxLength={80} autoFocus/></label>{message('name')}</div>}
    {mode !== 'reset' && <div className="auth-field"><label>Email<input {...inputProps('email')} type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com"/></label>{message('email')}</div>}
    {['login', 'signup', 'reset'].includes(mode) && <div className="auth-field">
      <label>Password<span className="password-input"><input {...inputProps('password')} type={show ? 'text' : 'password'} required maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/>
        <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17}/> : <Eye size={17}/>}</button></span></label>
      {message('password')}
      {creatingPassword && <ul className="password-rules" aria-label="Password requirements">{passwordRules(values.password).map(([label, valid]) => <li className={valid ? 'met' : ''} key={label}>
        {valid ? <Check size={13}/> : <Circle size={11}/>} {label}</li>)}</ul>}
    </div>}
    {creatingPassword && <div className="auth-field"><label>Confirm password<span className="password-input">
      <input {...inputProps('confirmPassword')} type={showConfirm ? 'text' : 'password'} required maxLength={128} autoComplete="new-password"/>
      <button type="button" aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'} onClick={() => setShowConfirm(!showConfirm)}>{showConfirm ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
    </span></label>{message('confirmPassword')}</div>}
    {mode === 'signup' && <label>Account type<select name="role" defaultValue="student"><option value="student">Student</option><option value="organizer">Organizer</option></select></label>}
  </>;
}
