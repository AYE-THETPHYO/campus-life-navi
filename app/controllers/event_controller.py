"""
行事に関するエンドポイント
"""
from flask import Blueprint, current_app, jsonify, request
from services.event_service import EventService

event_bp = Blueprint('event', __name__)
event_service = EventService()

@event_bp.route('/events', methods=['GET'])
def get_events():
    """行事一覧を取得（フィルター対応）"""
    try:
        # クエリパラメータを取得
        month = request.args.get('month')
        area = request.args.get('area')

        # 月が指定されている場合は1〜12の範囲のみ受け付ける（範囲外や数字以外は400エラー）
        month_num = None
        if month:
            try:
                month_num = int(month)
            except ValueError:
                month_num = None
            if month_num is None or not 1 <= month_num <= 12:
                return jsonify({'error': '月は1〜12の範囲で指定してください'}), 400

        # フィルター適用（月と棟の両方が指定されていれば、両方の条件で絞り込む）
        if month and area:
            events = event_service.get_events_by_month_and_area(month_num, area)
        elif month:
            events = event_service.get_events_by_month(month_num)
        elif area:
            events = event_service.get_events_by_area(area)
        else:
            events = event_service.get_all_events()

        return jsonify(events)
    except Exception:
        # 詳細はサーバーログにだけ記録し、利用者には決まったメッセージを返す
        current_app.logger.exception('行事の取得でエラーが発生しました')
        return jsonify({'error': '行事の取得に失敗しました'}), 500

@event_bp.route('/events/search', methods=['GET'])
def search_events():
    """行事を検索"""
    try:
        keyword = request.args.get('q', '')
        if not keyword:
            return jsonify({'error': 'キーワードが指定されていません'}), 400

        events = event_service.search_events(keyword)
        return jsonify(events)
    except Exception:
        # 詳細はサーバーログにだけ記録し、利用者には決まったメッセージを返す
        current_app.logger.exception('行事の検索でエラーが発生しました')
        return jsonify({'error': '行事の検索に失敗しました'}), 500
