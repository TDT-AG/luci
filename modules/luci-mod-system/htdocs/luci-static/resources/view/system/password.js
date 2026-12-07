'use strict';
'require view';
'require dom';
'require ui';
'require form';
'require rpc';

var formData = {
	password: {
		username: L.env.username,
		oldpw: null,
		pw1: null,
		pw2: null
	}
};

var callSetPassword = rpc.declare({
	object: 'luci',
	method: 'setPassword',
	params: [ 'username', 'password', 'oldpassword' ]
});

/* Return the message for a failed setPassword call */
function failureMessage(res) {
	switch (res?.error) {
	case 'login':
		return _('The current password is not correct.');

	case 'length':
		return _('Policy: min. length of %s characters').format(res.length);

	case 'digits':
		return _('Policy: contain digits');

	case 'uc_lc':
		return _('Policy: contain uppercase/lowercase');

	case 'special_characters':
		return _('Policy: contain special characters');

	default:
		return _('Failed to change the system password.');
	}
}

return view.extend({
	checkPassword: function(section_id, value) {
		var strength = document.querySelector('.cbi-value-description'),
		    strongRegex = new RegExp("^(?=.{8,})(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*\\W).*$", "g"),
		    mediumRegex = new RegExp("^(?=.{7,})(((?=.*[A-Z])(?=.*[a-z]))|((?=.*[A-Z])(?=.*[0-9]))|((?=.*[a-z])(?=.*[0-9]))).*$", "g"),
		    enoughRegex = new RegExp("(?=.{6,}).*", "g");

		if (strength && value.length) {
			if (false == enoughRegex.test(value))
				strength.innerHTML = '%s: <span style="color:red">%s</span>'.format(_('Password strength'), _('More Characters'));
			else if (strongRegex.test(value))
				strength.innerHTML = '%s: <span style="color:green">%s</span>'.format(_('Password strength'), _('Strong'));
			else if (mediumRegex.test(value))
				strength.innerHTML = '%s: <span style="color:orange">%s</span>'.format(_('Password strength'), _('Medium'));
			else
				strength.innerHTML = '%s: <span style="color:red">%s</span>'.format(_('Password strength'), _('Weak'));
		}

		return true;
	},

	render: function() {
		var m, s, o;

		m = new form.JSONMap(formData, _('Router Password'), _('Changes the password of the logged in user.'));

		s = m.section(form.NamedSection, 'password', 'password');

		o = s.option(form.Value, 'username', _('Login name'));
		o.readonly = true;

		o = s.option(form.Value, 'oldpw', _('Current password'));
		o.password = true;

		o = s.option(form.Value, 'pw1', _('New password'));
		o.password = true;
		o.validate = this.checkPassword;

		o = s.option(form.Value, 'pw2', _('Confirmation'), ' ');
		o.password = true;
		o.renderWidget = function(/* ... */) {
			var node = form.Value.prototype.renderWidget.apply(this, arguments);

			node.querySelector('input').addEventListener('keydown', function(ev) {
				if (ev.keyCode == 13 && !ev.currentTarget.classList.contains('cbi-input-invalid'))
					document.querySelector('.cbi-button-save').click();
			});

			return node;
		};

		return m.render();
	},

	handleSave: function() {
		var map = document.querySelector('.cbi-map');

		return dom.callClassMethod(map, 'save').then(function() {
			var data = formData.password;

			if (data.pw1 == null || data.pw1.length == 0)
				return;

			if (data.pw1 != data.pw2) {
				ui.addNotification(null, E('p', _('Given password confirmation did not match, password not changed!')), 'danger');
				return;
			}

			return callSetPassword(data.username, data.pw1, data.oldpw || '').then(function(res) {
				if (res && res.result)
					ui.addNotification(null, E('p', _('The system password has been successfully changed.')), 'info');
				else
					ui.addNotification(null, E('p', failureMessage(res)), 'danger');
			}).catch(function(err) {
				ui.addNotification(null, E('p', [ _('Failed to change the system password.'), ' ', err.message ]), 'danger');
			}).then(function() {
				data.oldpw = null;
				data.pw1 = null;
				data.pw2 = null;

				dom.callClassMethod(map, 'render');
			});
		});
	},

	handleSaveApply: null,
	handleReset: null
});
