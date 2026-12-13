import React, { useState } from 'react';
import InterfaceIcon from './InterfaceIcon.jsx';

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return <span className="input-wrap password-field">
    <input {...props} dir="ltr" type={visible ? 'text' : 'password'} />
    <button className="password-toggle" type="button" aria-label={visible ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
      onClick={() => setVisible(value => !value)}>
      <InterfaceIcon name={visible ? 'eyeOff' : 'eye'} />
    </button>
  </span>;
}
