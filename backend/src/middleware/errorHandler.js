const safeRequestId = (req) => req.requestId || 'unavailable';

const logInternalError = (req, error) => {
    const errorType = /^[A-Za-z][A-Za-z0-9]*$/.test(error?.name || '') ? error.name : 'Error';
    console.error(`[Aura Lips] Request ${safeRequestId(req)} failed (${errorType}).`);
};

const respondWithInternalError = (res, error) => {
    const requestId = res.locals?.requestId;
    const req = { requestId };
    logInternalError(req, error);
    return res.status(500).json({
        message: 'Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau.',
        ...(requestId ? { requestId } : {}),
    });
};

const errorHandler = (error, req, res, next) => {
    if (res.headersSent) return next(error);

    const status = Number(error.statusCode || error.status) || 500;
    if (status >= 500) {
        logInternalError(req, error);
        return res.status(500).json({
            message: 'Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau.',
            requestId: safeRequestId(req),
        });
    }

    const messages = {
        400: 'Yêu cầu không hợp lệ.',
        403: 'Origin không được phép truy cập API.',
        404: 'Không tìm thấy tài nguyên.',
        413: 'Dữ liệu gửi lên vượt quá giới hạn cho phép.',
    };
    return res.status(status).json({
        message: messages[status] || 'Yêu cầu không thể xử lý.',
        requestId: safeRequestId(req),
    });
};

module.exports = { errorHandler, respondWithInternalError };
