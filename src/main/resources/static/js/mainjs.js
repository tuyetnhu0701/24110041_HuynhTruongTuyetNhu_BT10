$(function () {
    function showAlert($alert, type, message) {
        $alert
            .removeClass('is-hidden alert-error alert-success')
            .addClass(type === 'success' ? 'alert-success' : 'alert-error')
            .text(message);
    }

    function clearAlert($alert) {
        $alert.addClass('is-hidden').text('');
    }

    function showRequestError($alert, xhr) {
        var message = xhr.responseJSON && xhr.responseJSON.detail
            ? xhr.responseJSON.detail
            : 'Đã xảy ra lỗi. Vui lòng thử lại.';
        showAlert($alert, 'error', message);
    }

    function setLoading($button, loading, loadingText) {
        if (loading) {
            $button.data('original-text', $button.text());
            $button.prop('disabled', true).addClass('is-loading').text(loadingText);
        } else {
            $button
                .prop('disabled', false)
                .removeClass('is-loading')
                .text($button.data('original-text'));
        }
    }

    function enablePasswordToggles() {
        $('.password-toggle').on('click', function () {
            var $button = $(this);
            var $input = $('#' + $button.attr('aria-controls'));
            var showPassword = $input.attr('type') === 'password';

            $input.attr('type', showPassword ? 'text' : 'password');
            $button.text(showPassword ? 'Ẩn' : 'Hiện');
            $button.attr('aria-label', showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        });
    }

    var $loginForm = $('#Login');
    if ($loginForm.length > 0) {
        var $loginAlert = $('#loginAlert');
        var loginParams = new URLSearchParams(window.location.search);
        if (loginParams.get('registered') === 'true') {
            var registeredEmail = sessionStorage.getItem('registeredEmail');
            if (registeredEmail) {
                $('#email').val(registeredEmail);
                sessionStorage.removeItem('registeredEmail');
            }
            showAlert(
                $loginAlert,
                'success',
                'Đăng ký thành công! Vui lòng đăng nhập bằng tài khoản vừa tạo.');
        }

        $loginForm.on('submit', function (event) {
            event.preventDefault();
            clearAlert($loginAlert);

            var $submitButton = $loginForm.find('[type="submit"]');
            setLoading($submitButton, true, 'Đang đăng nhập…');
            $.ajax({
                url: '/auth/login',
                method: 'POST',
                contentType: 'application/json',
                data: JSON.stringify({
                    email: $('#email').val(),
                    password: $('#password').val()
                }),
                success: function (response) {
                    if (!response || !response.token) {
                        showAlert($loginAlert, 'error', 'Máy chủ không trả về JWT hợp lệ.');
                        return;
                    }
                    localStorage.setItem('token', response.token);
                    window.location.href = '/user/profile';
                },
                error: function (xhr) {
                    showRequestError($loginAlert, xhr);
                },
                complete: function () {
                    setLoading($submitButton, false);
                }
            });
        });
    }

    var $registerForm = $('#Register');
    if ($registerForm.length > 0) {
        var $registerAlert = $('#registerAlert');
        $registerForm.on('submit', function (event) {
            event.preventDefault();
            clearAlert($registerAlert);

            var email = $('#registerEmail').val();
            var $submitButton = $registerForm.find('[type="submit"]');
            setLoading($submitButton, true, 'Đang tạo tài khoản…');
            $.ajax({
                url: '/auth/signup',
                method: 'POST',
                contentType: 'application/json',
                data: JSON.stringify({
                    fullName: $('#fullName').val(),
                    email: email,
                    password: $('#registerPassword').val()
                }),
                success: function () {
                    localStorage.removeItem('token');
                    sessionStorage.setItem('registeredEmail', email);
                    window.location.href = '/login?registered=true';
                },
                error: function (xhr) {
                    showRequestError($registerAlert, xhr);
                },
                complete: function () {
                    setLoading($submitButton, false);
                }
            });
        });
    }

    function initialsFromName(name) {
        var parts = (name || '').trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) {
            return '?';
        }
        var initials = parts.length === 1
            ? Array.from(parts[0]).slice(0, 2).join('')
            : Array.from(parts[0])[0] + Array.from(parts[parts.length - 1])[0];
        return initials.toLocaleUpperCase('vi');
    }

    function validImageUrl(value) {
        if (!value) {
            return false;
        }
        try {
            var url = new URL(value, window.location.href);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch (error) {
            return false;
        }
    }

    function formatDate(value) {
        if (!value) {
            return '—';
        }
        var date = new Date(value);
        return Number.isNaN(date.getTime()) ? value : date.toLocaleString('vi-VN');
    }

    function renderAvatar(user) {
        var $avatar = $('#profileAvatar');
        var $image = $avatar.find('img');
        var $fallback = $avatar.find('.avatar-fallback');
        $fallback.text(initialsFromName(user.fullName));

        if (!validImageUrl(user.images)) {
            $image.addClass('is-hidden').removeAttr('src');
            $fallback.removeClass('is-hidden');
            return;
        }

        $image
            .off('load error')
            .one('load', function () {
                $fallback.addClass('is-hidden');
                $image.removeClass('is-hidden');
            })
            .one('error', function () {
                $image.addClass('is-hidden').removeAttr('src');
                $fallback.removeClass('is-hidden');
            })
            .attr('src', user.images);
    }

    function renderUsers(users) {
        var $body = $('#usersTableBody').empty();
        if (!Array.isArray(users) || users.length === 0) {
            $body.append($('<tr>').append(
                $('<td>', { colspan: 4, class: 'empty-state', text: 'Chưa có tài khoản.' })));
            return;
        }

        users.forEach(function (user) {
            var $row = $('<tr>');
            $row.append($('<td>').text(user.id == null ? '—' : user.id));
            $row.append($('<td>').text(user.fullName || '—'));
            $row.append($('<td>').text(user.email || '—'));
            $row.append($('<td>').text(formatDate(user.createdAt)));
            $body.append($row);
        });
    }

    var $profile = $('#profile');
    if ($profile.length > 0) {
        var token = localStorage.getItem('token');
        if (!token) {
            localStorage.removeItem('token');
            window.location.replace('/login');
            return;
        }

        var $profileAlert = $('#profileAlert');
        var authorizationHeaders = { Authorization: 'Bearer ' + token };
        $('#tokenValue').text(token);

        function handleUnauthorized(xhr) {
            if (xhr.status === 401) {
                localStorage.removeItem('token');
                window.location.replace('/login');
                return true;
            }
            return false;
        }

        $.ajax({
            url: '/users/me',
            method: 'GET',
            headers: authorizationHeaders,
            success: function (user) {
                var name = user.fullName || 'Người dùng';
                $('#profileName, #accountFullName').text(name);
                $('#profileEmail, #accountEmail').text(user.email || '—');
                $('#accountId').text(user.id == null ? '—' : user.id);
                $('#accountCreatedAt').text(formatDate(user.createdAt));
                renderAvatar(user);
            },
            error: function (xhr) {
                if (!handleUnauthorized(xhr)) {
                    showRequestError($profileAlert, xhr);
                }
            }
        });

        function loadUsers() {
            var $reloadButton = $('#reloadUsers');
            setLoading($reloadButton, true, 'Đang tải…');
            $.ajax({
                url: '/users/',
                method: 'GET',
                headers: authorizationHeaders,
                success: renderUsers,
                error: function (xhr) {
                    if (!handleUnauthorized(xhr)) {
                        showRequestError($profileAlert, xhr);
                    }
                },
                complete: function () {
                    setLoading($reloadButton, false);
                }
            });
        }

        $('#reloadUsers').on('click', loadUsers);
        loadUsers();

        $('#copyToken').on('click', function () {
            var copied = function () {
                showAlert($profileAlert, 'success', 'Đã sao chép');
            };
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(token).then(copied, function () {
                    showAlert($profileAlert, 'error', 'Không thể sao chép token trên trình duyệt này.');
                });
                return;
            }

            var $temporaryInput = $('<textarea>')
                .val(token)
                .css({ position: 'fixed', opacity: 0 })
                .appendTo('body');
            $temporaryInput[0].select();
            var didCopy = document.execCommand('copy');
            $temporaryInput.remove();
            if (didCopy) {
                copied();
            } else {
                showAlert($profileAlert, 'error', 'Không thể sao chép token trên trình duyệt này.');
            }
        });
    }

    $('#logout').on('click', function () {
        localStorage.removeItem('token');
        window.location.href = '/login';
    });

    enablePasswordToggles();
});
