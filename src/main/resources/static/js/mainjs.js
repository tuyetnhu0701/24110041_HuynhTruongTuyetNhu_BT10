$(function () {
    localStorage.removeItem('token');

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

    function clearSessionTokens() {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('token');
    }

    function getAccessToken() {
        return localStorage.getItem('accessToken');
    }

    function getRefreshToken() {
        return localStorage.getItem('refreshToken');
    }

    function authorizationHeaders() {
        return { Authorization: 'Bearer ' + getAccessToken() };
    }

    function encodePassword(password) {
        try {
            return btoa(password);
        } catch (error) {
            var bytes = new TextEncoder().encode(password);
            var binary = Array.from(bytes, function (byte) {
                return String.fromCharCode(byte);
            }).join('');
            return btoa(binary);
        }
    }

    function decodePassword(encodedPassword) {
        var binary = atob(encodedPassword);
        try {
            var bytes = Uint8Array.from(binary, function (character) {
                return character.charCodeAt(0);
            });
            return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch (error) {
            return binary;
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

    function showModal($modal) {
        $modal.removeClass('is-hidden');
        $('body').addClass('modal-open');
        $modal.find('button:not(:disabled), input:not(:disabled)').first().trigger('focus');
    }

    function closeModal($modal) {
        $modal.addClass('is-hidden');
        if ($('.modal-backdrop:not(.is-hidden)').length === 0) {
            $('body').removeClass('modal-open');
        }
    }

    var $loginForm = $('#Login');
    if ($loginForm.length > 0) {
        var $loginAlert = $('#loginAlert');
        var loginParams = new URLSearchParams(window.location.search);
        var justRegistered = loginParams.get('registered') === 'true';

        if (justRegistered) {
            var registeredEmail = sessionStorage.getItem('registeredEmail');
            if (registeredEmail) {
                $('#email').val(registeredEmail);
                sessionStorage.removeItem('registeredEmail');
            }
            showAlert(
                $loginAlert,
                'success',
                'Đăng ký thành công! Vui lòng đăng nhập bằng tài khoản vừa tạo.');
        } else {
            var rememberedAuth = localStorage.getItem('rememberedAuth');
            if (rememberedAuth) {
                try {
                    var credentials = JSON.parse(rememberedAuth);
                    if (credentials.email && credentials.password) {
                        $('#email').val(credentials.email);
                        $('#password').val(decodePassword(credentials.password));
                        $('#rememberMe').prop('checked', true);
                    } else {
                        localStorage.removeItem('rememberedAuth');
                    }
                } catch (error) {
                    localStorage.removeItem('rememberedAuth');
                }
            }
        }

        $loginForm.on('submit', function (event) {
            event.preventDefault();
            clearAlert($loginAlert);

            var email = $('#email').val();
            var password = $('#password').val();
            var $submitButton = $loginForm.find('[type="submit"]');
            setLoading($submitButton, true, 'Đang đăng nhập…');
            $.ajax({
                url: '/auth/login',
                method: 'POST',
                contentType: 'application/json',
                data: JSON.stringify({ email: email, password: password }),
                success: function (response) {
                    if (!response || !response.accessToken || !response.refreshToken) {
                        showAlert($loginAlert, 'error', 'Máy chủ không trả về đủ token xác thực.');
                        return;
                    }
                    localStorage.setItem('accessToken', response.accessToken);
                    localStorage.setItem('refreshToken', response.refreshToken);
                    if ($('#rememberMe').is(':checked')) {
                        localStorage.setItem('rememberedAuth', JSON.stringify({
                            email: email,
                            password: encodePassword(password)
                        }));
                    } else {
                        localStorage.removeItem('rememberedAuth');
                    }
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
                    clearSessionTokens();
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

    function validImageSource(value) {
        if (!value) {
            return false;
        }
        if (/^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)) {
            return true;
        }
        try {
            var url = new URL(value);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch (error) {
            return false;
        }
    }

    function validImageUrl(value) {
        if (!value) {
            return false;
        }
        try {
            var url = new URL(value);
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

        if (!validImageSource(user.images)) {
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
        if (!getAccessToken()) {
            clearSessionTokens();
            window.location.replace('/login');
            return;
        }

        var $profileAlert = $('#profileAlert');
        var profileUser = null;
        var $logoutModal = $('#logoutModal');
        var $revokeAllModal = $('#revokeAllModal');
        var $revokeAllModalAlert = $('#revokeAllModalAlert');
        var $avatarModal = $('#avatarModal');
        var $avatarModalAlert = $('#avatarModalAlert');
        var previewObjectUrl = null;
        var avatarFileRequestId = 0;
        var pendingAvatarValue = '';

        function handleUnauthorized(xhr) {
            if (xhr.status === 401) {
                clearSessionTokens();
                window.location.replace('/login');
                return true;
            }
            return false;
        }

        function loadTokens() {
            var $reloadButton = $('#reloadTokens');
            setLoading($reloadButton, true, 'Đang tải…');
            $.ajax({
                url: '/auth/tokens',
                method: 'GET',
                headers: authorizationHeaders(),
                success: renderTokens,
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

        function renderTokens(tokens) {
            var $body = $('#tokenTableBody').empty();
            if (!Array.isArray(tokens) || tokens.length === 0) {
                $body.append($('<tr>').append(
                    $('<td>', { colspan: 6, class: 'empty-state', text: 'Chưa có token trong database.' })));
                return;
            }

            tokens.forEach(function (token) {
                var expiration = token.expiresAt ? new Date(token.expiresAt).getTime() : 0;
                var active = !token.revoked && !token.expired && expiration > Date.now();
                var status = active ? 'Hoạt động' : (token.revoked || token.expired ? 'Đã thu hồi' : 'Hết hạn');
                var typeClass = token.tokenType === 'REFRESH' ? 'token-type-refresh' : 'token-type-access';
                var $row = $('<tr>');
                $row.append($('<td>').text(token.id == null ? '—' : token.id));
                $row.append($('<td>').append(
                    $('<span>', {
                        class: 'token-type-badge ' + typeClass,
                        text: token.tokenType || '—'
                    })));
                $row.append($('<td>').append(
                    $('<code>', { class: 'table-token-preview', text: token.tokenPreview || '—' })));
                $row.append($('<td>').append(
                    $('<span>', {
                        class: 'token-status-badge ' + (active ? 'token-status-active' : 'token-status-revoked'),
                        text: status
                    })));
                $row.append($('<td>').text(formatDate(token.expiresAt)));

                var $actionCell = $('<td>');
                if (active) {
                    $('<button>', {
                        class: 'token-revoke-button',
                        type: 'button',
                        text: 'Revoke'
                    }).data('token-value', token.token).appendTo($actionCell);
                }
                $row.append($actionCell);
                $body.append($row);
            });
        }

        function renderSessionTokens() {
            $('#accessTokenValue').text(getAccessToken() || '—');
            $('#refreshTokenValue').text(getRefreshToken() || '—');
        }

        function loadUsers() {
            var $reloadButton = $('#reloadUsers');
            setLoading($reloadButton, true, 'Đang tải…');
            $.ajax({
                url: '/users/',
                method: 'GET',
                headers: authorizationHeaders(),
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

        function clearPreviewObjectUrl() {
            if (previewObjectUrl) {
                URL.revokeObjectURL(previewObjectUrl);
                previewObjectUrl = null;
            }
        }

        function displayAvatarPreview(source) {
            if (!source) {
                $('#avatarPreview').addClass('is-hidden').removeAttr('src');
                $('#avatarPreviewFallback').removeClass('is-hidden');
                return;
            }
            $('#avatarPreview')
                .off('error')
                .one('error', function () {
                    showAlert($avatarModalAlert, 'error', 'Không thể tải ảnh xem trước.');
                    $('#avatarPreview').addClass('is-hidden');
                    $('#avatarPreviewFallback').removeClass('is-hidden');
                })
                .attr('src', source)
                .removeClass('is-hidden');
            $('#avatarPreviewFallback').addClass('is-hidden');
        }

        function resetAvatarModal() {
            avatarFileRequestId++;
            clearPreviewObjectUrl();
            pendingAvatarValue = '';
            $('#avatarFile, #avatarUrl').val('');
            $('#saveAvatar').prop('disabled', false).removeClass('is-loading').text('Lưu ảnh đại diện');
            clearAlert($avatarModalAlert);
            $('#avatarPreviewFallback').text('Ảnh xem trước');
            displayAvatarPreview('');
        }

        function resizeImageFile(file) {
            return new Promise(function (resolve, reject) {
                if (!file.type || !file.type.startsWith('image/')) {
                    reject(new Error('Vui lòng chọn một tệp hình ảnh hợp lệ.'));
                    return;
                }
                if (file.size > 10 * 1024 * 1024) {
                    reject(new Error('Kích thước ảnh tối đa là 10 MB.'));
                    return;
                }

                var imageUrl = URL.createObjectURL(file);
                var image = new Image();
                image.onload = function () {
                    try {
                        var scale = Math.min(256 / image.naturalWidth, 256 / image.naturalHeight, 1);
                        var canvas = document.createElement('canvas');
                        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                        var context = canvas.getContext('2d');
                        if (!context) {
                            throw new Error('Không thể xử lý ảnh trên trình duyệt này.');
                        }
                        context.fillStyle = '#ffffff';
                        context.fillRect(0, 0, canvas.width, canvas.height);
                        context.drawImage(image, 0, 0, canvas.width, canvas.height);
                        resolve(canvas.toDataURL('image/jpeg', 0.82));
                    } catch (error) {
                        reject(error);
                    } finally {
                        URL.revokeObjectURL(imageUrl);
                    }
                };
                image.onerror = function () {
                    URL.revokeObjectURL(imageUrl);
                    reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
                };
                image.src = imageUrl;
            });
        }

        function copyToken(value) {
            if (!value) {
                showAlert($profileAlert, 'error', 'Không có token để sao chép.');
                return;
            }
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(value).then(function () {
                    showAlert($profileAlert, 'success', 'Đã sao chép token.');
                }, function () {
                    showAlert($profileAlert, 'error', 'Không thể sao chép token trên trình duyệt này.');
                });
                return;
            }

            var $temporaryInput = $('<textarea>')
                .val(value)
                .css({ position: 'fixed', opacity: 0 })
                .appendTo('body');
            $temporaryInput[0].select();
            var didCopy = document.execCommand('copy');
            $temporaryInput.remove();
            showAlert(
                $profileAlert,
                didCopy ? 'success' : 'error',
                didCopy ? 'Đã sao chép token.' : 'Không thể sao chép token trên trình duyệt này.');
        }

        renderSessionTokens();
        $.ajax({
            url: '/users/me',
            method: 'GET',
            headers: authorizationHeaders(),
            success: function (user) {
                profileUser = user;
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
        $('#reloadUsers').on('click', loadUsers);
        $('#reloadTokens').on('click', loadTokens);
        loadUsers();
        loadTokens();

        $('.copy-token').on('click', function () {
            var token = $(this).data('token') === 'refresh' ? getRefreshToken() : getAccessToken();
            copyToken(token);
        });

        $('#refreshTokens').on('click', function () {
            var refreshToken = getRefreshToken();
            if (!refreshToken) {
                showAlert($profileAlert, 'error', 'Không tìm thấy Refresh Token. Vui lòng đăng nhập lại.');
                return;
            }
            clearAlert($profileAlert);
            var $button = $(this);
            setLoading($button, true, 'Đang làm mới…');
            $.ajax({
                url: '/auth/refresh-token',
                method: 'POST',
                contentType: 'application/json',
                data: JSON.stringify({ refreshToken: refreshToken }),
                success: function (response) {
                    if (!response || !response.accessToken || !response.refreshToken) {
                        showAlert($profileAlert, 'error', 'Máy chủ không trả về đủ token xác thực.');
                        return;
                    }
                    localStorage.setItem('accessToken', response.accessToken);
                    localStorage.setItem('refreshToken', response.refreshToken);
                    renderSessionTokens();
                    showAlert($profileAlert, 'success', 'Token đã được làm mới thành công.');
                    loadTokens();
                },
                error: function (xhr) {
                    if (!handleUnauthorized(xhr)) {
                        showRequestError($profileAlert, xhr);
                    }
                },
                complete: function () {
                    setLoading($button, false);
                }
            });
        });

        $('#tokenTableBody').on('click', '.token-revoke-button', function () {
            var tokenValue = $(this).data('token-value');
            var currentAccessToken = getAccessToken();
            var $button = $(this);
            $button.prop('disabled', true).text('Đang thu hồi…');
            $.ajax({
                url: '/auth/revoke',
                method: 'POST',
                contentType: 'application/json',
                headers: authorizationHeaders(),
                data: JSON.stringify({ token: tokenValue }),
                success: function () {
                    if (tokenValue === currentAccessToken) {
                        clearSessionTokens();
                        window.location.replace('/login');
                        return;
                    }
                    if (tokenValue === getRefreshToken()) {
                        localStorage.removeItem('refreshToken');
                        renderSessionTokens();
                    }
                    showAlert($profileAlert, 'success', 'Token đã được thu hồi.');
                    loadTokens();
                },
                error: function (xhr) {
                    if (!handleUnauthorized(xhr)) {
                        showRequestError($profileAlert, xhr);
                    }
                },
                complete: function () {
                    $button.prop('disabled', false).text('Revoke');
                }
            });
        });

        $('#logout').on('click', function () {
            clearAlert($('#logoutModalAlert'));
            showModal($logoutModal);
        });
        $('#cancelLogout').on('click', function () {
            closeModal($logoutModal);
        });
        $('#confirmLogout').on('click', function () {
            var $button = $(this);
            var refreshToken = getRefreshToken();
            setLoading($button, true, 'Đang đăng xuất…');
            $.ajax({
                url: '/auth/logout',
                method: 'POST',
                contentType: 'application/json',
                headers: authorizationHeaders(),
                data: refreshToken ? JSON.stringify({ refreshToken: refreshToken }) : undefined,
                success: function () {
                    clearSessionTokens();
                    window.location.href = '/login';
                },
                error: function (xhr) {
                    if (!handleUnauthorized(xhr)) {
                        showRequestError($('#logoutModalAlert'), xhr);
                    }
                },
                complete: function () {
                    setLoading($button, false);
                }
            });
        });
        $logoutModal.on('click', function (event) {
            if (event.target === this) {
                closeModal($logoutModal);
            }
        });

        $('#showRevokeAll').on('click', function () {
            clearAlert($revokeAllModalAlert);
            showModal($revokeAllModal);
        });
        $('#cancelRevokeAll').on('click', function () {
            closeModal($revokeAllModal);
        });
        $('#confirmRevokeAll').on('click', function () {
            var $button = $(this);
            setLoading($button, true, 'Đang thu hồi…');
            $.ajax({
                url: '/auth/revoke-all',
                method: 'POST',
                headers: authorizationHeaders(),
                success: function () {
                    clearSessionTokens();
                    window.location.replace('/login');
                },
                error: function (xhr) {
                    if (!handleUnauthorized(xhr)) {
                        showRequestError($revokeAllModalAlert, xhr);
                    }
                },
                complete: function () {
                    setLoading($button, false);
                }
            });
        });
        $revokeAllModal.on('click', function (event) {
            if (event.target === this) {
                closeModal($revokeAllModal);
            }
        });

        function displayAvatarPreview(source) {
            if (!source) {
                $('#avatarPreview').addClass('is-hidden').removeAttr('src');
                $('#avatarPreviewFallback').removeClass('is-hidden');
                return;
            }
            $('#avatarPreview')
                .off('error')
                .one('error', function () {
                    showAlert($avatarModalAlert, 'error', 'Không thể tải ảnh xem trước.');
                    $('#avatarPreview').addClass('is-hidden');
                    $('#avatarPreviewFallback').removeClass('is-hidden');
                })
                .attr('src', source)
                .removeClass('is-hidden');
            $('#avatarPreviewFallback').addClass('is-hidden');
        }

        function resetAvatarModal() {
            avatarFileRequestId++;
            clearPreviewObjectUrl();
            pendingAvatarValue = '';
            $('#avatarFile, #avatarUrl').val('');
            $('#saveAvatar').prop('disabled', false).removeClass('is-loading').text('Lưu ảnh đại diện');
            clearAlert($avatarModalAlert);
            $('#avatarPreviewFallback').text('Ảnh xem trước');
            displayAvatarPreview('');
        }

        function resizeImageFile(file) {
            return new Promise(function (resolve, reject) {
                if (!file.type || !file.type.startsWith('image/')) {
                    reject(new Error('Vui lòng chọn một tệp hình ảnh hợp lệ.'));
                    return;
                }
                if (file.size > 10 * 1024 * 1024) {
                    reject(new Error('Kích thước ảnh tối đa là 10 MB.'));
                    return;
                }

                var imageUrl = URL.createObjectURL(file);
                var image = new Image();
                image.onload = function () {
                    try {
                        var scale = Math.min(256 / image.naturalWidth, 256 / image.naturalHeight, 1);
                        var canvas = document.createElement('canvas');
                        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
                        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
                        var context = canvas.getContext('2d');
                        if (!context) {
                            throw new Error('Không thể xử lý ảnh trên trình duyệt này.');
                        }
                        context.fillStyle = '#ffffff';
                        context.fillRect(0, 0, canvas.width, canvas.height);
                        context.drawImage(image, 0, 0, canvas.width, canvas.height);
                        resolve(canvas.toDataURL('image/jpeg', 0.82));
                    } catch (error) {
                        reject(error);
                    } finally {
                        URL.revokeObjectURL(imageUrl);
                    }
                };
                image.onerror = function () {
                    URL.revokeObjectURL(imageUrl);
                    reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
                };
                image.src = imageUrl;
            });
        }

        $('#editAvatar').on('click', function () {
            resetAvatarModal();
            if (profileUser) {
                displayAvatarPreview(validImageSource(profileUser.images) ? profileUser.images : '');
                if (!validImageSource(profileUser.images)) {
                    $('#avatarPreviewFallback').text(initialsFromName(profileUser.fullName));
                }
            }
            showModal($avatarModal);
        });
        $('#cancelAvatar').on('click', function () {
            closeModal($avatarModal);
            resetAvatarModal();
        });
        $avatarModal.on('click', function (event) {
            if (event.target === this) {
                closeModal($avatarModal);
                resetAvatarModal();
            }
        });

        $('#avatarFile').on('change', function () {
            var file = this.files && this.files[0];
            avatarFileRequestId++;
            var requestId = avatarFileRequestId;
            pendingAvatarValue = '';
            $('#avatarUrl').val('');
            clearAlert($avatarModalAlert);
            if (!file) {
                clearPreviewObjectUrl();
                displayAvatarPreview('');
                return;
            }

            clearPreviewObjectUrl();
            previewObjectUrl = URL.createObjectURL(file);
            displayAvatarPreview(previewObjectUrl);
            $('#saveAvatar').prop('disabled', true);
            resizeImageFile(file).then(function (dataUrl) {
                if (requestId !== avatarFileRequestId) {
                    return;
                }
                clearPreviewObjectUrl();
                pendingAvatarValue = dataUrl;
                displayAvatarPreview(dataUrl);
                $('#saveAvatar').prop('disabled', false);
            }).catch(function (error) {
                if (requestId !== avatarFileRequestId) {
                    return;
                }
                clearPreviewObjectUrl();
                $('#avatarFile').val('');
                displayAvatarPreview('');
                $('#saveAvatar').prop('disabled', false);
                showAlert($avatarModalAlert, 'error', error.message);
            });
        });

        $('#avatarUrl').on('input', function () {
            avatarFileRequestId++;
            clearPreviewObjectUrl();
            $('#avatarFile').val('');
            pendingAvatarValue = '';
            var imageUrl = $(this).val().trim();
            if (validImageUrl(imageUrl)) {
                pendingAvatarValue = imageUrl;
                displayAvatarPreview(imageUrl);
            } else {
                displayAvatarPreview('');
            }
        });

        $('#saveAvatar').on('click', function () {
            var imageValue = pendingAvatarValue;
            if (!imageValue || !validImageSource(imageValue)) {
                showAlert($avatarModalAlert, 'error', 'Vui lòng chọn ảnh hoặc nhập đường dẫn ảnh hợp lệ.');
                return;
            }

            clearAlert($avatarModalAlert);
            var $saveButton = $('#saveAvatar');
            setLoading($saveButton, true, 'Đang lưu…');
            $.ajax({
                url: '/users/avatar',
                method: 'PUT',
                contentType: 'application/json',
                headers: authorizationHeaders(),
                data: JSON.stringify({ images: imageValue }),
                success: function (updatedUser) {
                    profileUser = updatedUser;
                    renderAvatar(updatedUser);
                    closeModal($avatarModal);
                    resetAvatarModal();
                    showAlert($profileAlert, 'success', 'Ảnh đại diện đã được cập nhật.');
                },
                error: function (xhr) {
                    if (!handleUnauthorized(xhr)) {
                        showRequestError($avatarModalAlert, xhr);
                    }
                },
                complete: function () {
                    setLoading($saveButton, false);
                }
            });
        });

        $('#logoutModal, #revokeAllModal, #avatarModal').on('keydown', function (event) {
            if (event.key === 'Escape') {
                closeModal($(this));
                if (this.id === 'avatarModal') {
                    resetAvatarModal();
                }
            }
        });
    }

    enablePasswordToggles();
});
