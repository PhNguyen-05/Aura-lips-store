const Supplier = require('../models/Supplier');

const list = async (_req, res, next) => {
    try { res.json(await Supplier.find().sort({ name: 1 }).limit(500)); } catch (error) { next(error); }
};
const create = async (req, res, next) => {
    try { res.status(201).json(await Supplier.create(req.body)); } catch (error) { next(error); }
};
const update = async (req, res, next) => {
    try {
        const item = await Supplier.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
        if (!item) return res.status(404).json({ message: 'Không tìm thấy nhà cung cấp.' });
        res.json(item);
    } catch (error) { next(error); }
};
const remove = async (req, res, next) => {
    try {
        const item = await Supplier.findByIdAndDelete(req.params.id);
        if (!item) return res.status(404).json({ message: 'Không tìm thấy nhà cung cấp.' });
        res.json({ message: 'Đã xóa nhà cung cấp.' });
    } catch (error) { next(error); }
};
module.exports = { list, create, update, remove };
