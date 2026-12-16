import { mount } from 'svelte';
import Popup from './Popup.svelte';
import '../newtab/app.css';

export default mount(Popup, { target: document.getElementById('app')! });
